local RESOURCE_NAME = GetCurrentResourceName()
local DISCORD_API = 'https://discord.com/api/v10'
local USER_AGENT = 'PhoenixProtocolLoadscreen/1.2'
local DEFAULT_AUTHOR = 'Phoenix Protocol'

local discordConfig = Config.discordUpdates
local fetchLimit = math.min(math.max(math.floor(tonumber(discordConfig.fetchLimit) or 10), 1), 100)
local refreshMs = math.max(math.floor(tonumber(discordConfig.refreshSeconds) or 60), 30) * 1000

local allowedImageExtensions = {
    avif = true,
    gif = true,
    jpeg = true,
    jpg = true,
    png = true,
    webp = true
}

local feedStates = {}
local tokenWarningShown = false

for _, feed in ipairs(discordConfig.feeds) do
    feedStates[feed.key] = {
        updates = {},
        busy = false,
        warning = '',
        contentWarned = false,
        lastStatus = 200
    }
end

local function log(message, ...)
    print(('[loadscreen] ' .. message):format(...))
end

local function asTable(value)
    return type(value) == 'table' and value or {}
end

local function firstString(...)
    for index = 1, select('#', ...) do
        local value = select(index, ...)

        if type(value) == 'string' and value ~= '' then
            return value
        end
    end
end

local function getFirstConvar(names)
    for _, name in ipairs(names) do
        local value = GetConvar(name, '')

        if value ~= '' then
            return value
        end
    end

    return ''
end

local function isImageUrl(url)
    local extension = (url:match('^[^?#]+') or url):match('%.(%w+)$')
    return extension ~= nil and allowedImageExtensions[extension:lower()] == true
end

local function containsText(collector, value)
    for _, part in ipairs(collector.parts) do
        if part:find(value, 1, true) then
            return true
        end
    end

    return false
end

local function addText(collector, value)
    if type(value) == 'string' and value ~= '' then
        collector.parts[#collector.parts + 1] = value
    end
end

local function addUrl(collector, url)
    if url and not containsText(collector, url) then
        addText(collector, url)
    end
end

local function addImage(collector, url)
    if type(url) ~= 'string' or url == '' or collector.seenImages[url] then
        return
    end

    collector.seenImages[url] = true
    collector.images[#collector.images + 1] = url
end

local function appendEmbed(collector, embed, url)
    local title = firstString(embed.title)

    if title and url then
        addText(collector, ('**[%s](%s)**'):format(title, url))
    elseif title then
        addText(collector, ('**%s**'):format(title))
    else
        addUrl(collector, url)
    end

    addText(collector, embed.description)

    for _, field in ipairs(asTable(embed.fields)) do
        local name = firstString(field.name)

        if name then
            addText(collector, ('**%s**'):format(name))
        end

        addText(collector, field.value)
    end

    local image = asTable(embed.image)
    addImage(collector, firstString(image.proxy_url, image.url))
end

local function appendMessage(collector, message)
    addText(collector, message.content)

    for _, embed in ipairs(asTable(message.embeds)) do
        local embedType = firstString(embed.type) or 'rich'
        local url = firstString(embed.url)

        if embedType == 'image' or embedType == 'gifv' then
            local thumbnail = asTable(embed.thumbnail)
            addImage(collector, firstString(thumbnail.proxy_url, thumbnail.url))
        elseif embedType == 'rich' or not (url and containsText(collector, url)) then
            appendEmbed(collector, embed, url)
        end
    end

    for _, attachment in ipairs(asTable(message.attachments)) do
        local url = firstString(attachment.url)
        local contentType = firstString(attachment.content_type) or ''

        if url and (contentType:sub(1, 6) == 'image/' or isImageUrl(url)) then
            addImage(collector, url)
        else
            addUrl(collector, url)
        end
    end
end

local function buildUpdate(message)
    local collector = { parts = {}, images = {}, seenImages = {} }

    appendMessage(collector, message)

    for _, snapshot in ipairs(asTable(message.message_snapshots)) do
        if type(snapshot) == 'table' and type(snapshot.message) == 'table' then
            appendMessage(collector, snapshot.message)
        end
    end

    if #collector.parts == 0 and #collector.images == 0 then
        return nil
    end

    local author = asTable(message.author)

    return {
        content = table.concat(collector.parts, '\n\n'),
        images = collector.images,
        timestamp = firstString(message.timestamp),
        author = firstString(author.global_name, author.username) or DEFAULT_AUTHOR
    }
end

local function normalizeMessages(messages, limit)
    local updates = {}

    for _, message in ipairs(messages) do
        if type(message) == 'table' then
            local update = buildUpdate(message)

            if update then
                updates[#updates + 1] = update

                if #updates >= limit then
                    break
                end
            end
        end
    end

    return updates
end

local function describeStatus(statusCode, feed)
    if statusCode == 401 then
        return ('check %s'):format(discordConfig.botTokenConvar)
    elseif statusCode == 403 then
        return 'give the bot View Channel and Read Message History'
    elseif statusCode == 404 then
        return ('check %s'):format(feed.channelConvar)
    elseif statusCode == 429 then
        return 'rate limited'
    elseif statusCode == 0 then
        return 'request failed'
    end

    return 'unexpected response'
end

local function setFeedWarning(state, warning)
    if state.warning == warning then
        return
    end

    state.warning = warning

    if warning ~= '' then
        log('%s', warning)
    end
end

local function fetchFeed(feed, token)
    local state = feedStates[feed.key]

    if state.busy then
        return
    end

    local channelId = GetConvar(feed.channelConvar, '')

    if channelId == '' then
        setFeedWarning(state, ('%s disabled: %s is empty. Define it before ensuring %s.')
            :format(feed.label, feed.channelConvar, RESOURCE_NAME))
        return
    elseif not channelId:match('^%d+$') then
        setFeedWarning(state, ('%s disabled: %s must contain only the numeric channel ID.')
            :format(feed.label, feed.channelConvar))
        return
    end

    setFeedWarning(state, '')
    state.busy = true

    local endpoint = ('%s/channels/%s/messages?limit=%d'):format(DISCORD_API, channelId, fetchLimit)
    local messageLimit = math.max(math.floor(tonumber(feed.messageLimit or discordConfig.messageLimit) or 3), 1)

    PerformHttpRequest(endpoint, function(statusCode, responseBody)
        state.busy = false

        if statusCode ~= 200 then
            if state.lastStatus ~= statusCode then
                log('%s: Discord returned HTTP %s (%s); keeping cached updates.',
                    feed.label, statusCode, describeStatus(statusCode, feed))
                state.lastStatus = statusCode
            end
            return
        end

        if state.lastStatus ~= 200 then
            log('%s: Discord connection restored.', feed.label)
            state.lastStatus = 200
        end

        local ok, messages = pcall(json.decode, responseBody or '')

        if not ok or type(messages) ~= 'table' then
            log('%s: Discord returned an invalid message response; keeping cached updates.', feed.label)
            return
        end

        local updates = normalizeMessages(messages, messageLimit)

        if #messages > 0 and #updates == 0 then
            if not state.contentWarned then
                log('%s: Discord granted channel access but stripped message content. Retoggle Message Content Intent and allow time for Discord to propagate it.', feed.label)
                state.contentWarned = true
            end
            return
        end

        state.contentWarned = false
        state.updates = updates
    end, 'GET', '', {
        ['Authorization'] = 'Bot ' .. token,
        ['User-Agent'] = USER_AGENT
    })
end

local function fetchDiscordUpdates()
    local tokenConvar = discordConfig.botTokenConvar
    local token = GetConvar(tokenConvar, '')

    if token == '' then
        if not tokenWarningShown then
            log('Discord updates disabled: %s is empty. Define it before ensuring %s.', tokenConvar, RESOURCE_NAME)
            tokenWarningShown = true
        end
        return
    end

    tokenWarningShown = false

    for _, feed in ipairs(discordConfig.feeds) do
        fetchFeed(feed, token)
    end
end

local function getSlideshowImages()
    local images = {}
    local directoryPath = ('@%s/images'):format(RESOURCE_NAME)
    local ok, directory = pcall(io.readdir, directoryPath)

    if not ok or not directory then
        log('Could not read %s; using the slides in index.html.', directoryPath)
        return images
    end

    for fileName in directory:lines() do
        local extension = fileName:match('%.([^%.]+)$')

        if extension and allowedImageExtensions[extension:lower()] then
            images[#images + 1] = 'images/' .. fileName
        end
    end

    directory:close()
    table.sort(images)

    return images
end

local slideshowImages = getSlideshowImages()

local function getServerInfo()
    local info = {}

    for _, field in ipairs(Config.serverConvars) do
        local value = GetConvar(field.name, '')

        if value ~= '' then
            info[#info + 1] = {
                name = field.name,
                label = field.label or (field.name:gsub('_', ' ')),
                value = value,
                link = field.link == true
            }
        end
    end

    return info
end

local function getUpdates()
    local updates = {}

    for _, feed in ipairs(discordConfig.feeds) do
        updates[feed.key] = feedStates[feed.key].updates
    end

    return updates
end

local function buildLoadscreenData()
    return {
        serverName = getFirstConvar(Config.serverNameConvars),
        serverDescription = GetConvar(Config.serverDescriptionConvar, ''),
        rules = Config.serverRules,
        info = getServerInfo(),
        updates = getUpdates(),
        images = slideshowImages
    }
end

CreateThread(function()
    while true do
        fetchDiscordUpdates()
        Wait(refreshMs)
    end
end)

AddEventHandler('playerConnecting', function(_, _, deferrals)
    deferrals.handover({
        loadscreen = buildLoadscreenData()
    })
end)