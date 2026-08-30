local function getFirstConvar(names)
    for _, name in ipairs(names) do
        local value = GetConvar(name, '')
        if value ~= '' then
            return value
        end
    end

    return ''
end

local discordUpdates = {}
local discordRequestInProgress = false
local discordContentWarningShown = false
local discordConfigWarning = ''

local function appendText(parts, value)
    if type(value) == 'string' and value ~= '' then
        parts[#parts + 1] = value
    end
end

local function appendMessageContent(parts, message)
    appendText(parts, message.content)

    for _, embed in ipairs(message.embeds or {}) do
        appendText(parts, embed.title and ('**' .. embed.title .. '**') or nil)
        appendText(parts, embed.description)
        appendText(parts, embed.url)
        appendText(parts, embed.image and embed.image.url or nil)

        for _, field in ipairs(embed.fields or {}) do
            appendText(parts, field.name and ('**' .. field.name .. '**') or nil)
            appendText(parts, field.value)
        end
    end

    for _, attachment in ipairs(message.attachments or {}) do
        appendText(parts, attachment.url)
    end
end

local function getMessageContent(message)
    local parts = {}
    appendMessageContent(parts, message)

    for _, snapshot in ipairs(message.message_snapshots or {}) do
        if type(snapshot.message) == 'table' then
            appendMessageContent(parts, snapshot.message)
        end
    end

    return table.concat(parts, '\n\n')
end

local function normalizeDiscordMessages(messages)
    local updates = {}

    for _, message in ipairs(messages) do
        local content = getMessageContent(message)

        if content ~= '' then
            updates[#updates + 1] = {
                content = content,
                timestamp = message.timestamp,
                author = message.author and (message.author.global_name or message.author.username) or 'Phoenix Protocol'
            }
        end

        if #updates >= Config.discordUpdates.messageLimit then
            break
        end
    end

    return updates
end

local RESOURCE_NAME = GetCurrentResourceName()

local allowedImageExtensions = {
    avif = true,
    gif = true,
    jpeg = true,
    jpg = true,
    png = true,
    webp = true
}

local function getSlideshowImages()
    local images = {}
    local directoryPath = ('@%s/images'):format(RESOURCE_NAME)

    local directory = io.readdir(directoryPath)

    if not directory then
        print(('[loadscreen] Could not read %s'):format(directoryPath))
        return images
    end

    for fileName in directory:lines() do
        local extension = fileName:match('%.([^%.]+)$')

        if extension then
            extension = extension:lower()

            if allowedImageExtensions[extension] then
                images[#images + 1] = 'images/' .. fileName
            end
        end
    end

    directory:close()
    table.sort(images)

    return images
end

local function fetchDiscordUpdates()
    if discordRequestInProgress then
        return
    end

    local tokenConvar = Config.discordUpdates.botTokenConvar
    local token = GetConvar(tokenConvar, '')
    local channelId = GetConvar(Config.discordUpdates.channelIdConvar, '')
    local configWarning = ''

    if token == '' then
        configWarning = ('Discord updates disabled: %s is empty. Define it before ensuring loadscreen.')
            :format(tokenConvar)
    elseif channelId == '' then
        configWarning = ('Discord updates disabled: %s is empty. Define it before ensuring loadscreen.')
            :format(Config.discordUpdates.channelIdConvar)
    elseif not channelId:match('^%d+$') then
        configWarning = ('Discord updates disabled: %s must contain only the numeric channel ID.')
            :format(Config.discordUpdates.channelIdConvar)
    end

    if configWarning ~= '' then
        if discordConfigWarning ~= configWarning then
            print(('[loadscreen] %s'):format(configWarning))
            discordConfigWarning = configWarning
        end
        return
    end

    discordConfigWarning = ''
    discordRequestInProgress = true
    local endpoint = ('https://discord.com/api/v10/channels/%s/messages?limit=%d')
        :format(channelId, Config.discordUpdates.fetchLimit)

    PerformHttpRequest(endpoint, function(statusCode, responseBody)
        discordRequestInProgress = false

        if statusCode ~= 200 then
            print(('[loadscreen] Discord returned HTTP %s; retaining cached updates.'):format(statusCode))
            return
        end

        local ok, messages = pcall(json.decode, responseBody)
        if not ok or type(messages) ~= 'table' then
            print('[loadscreen] Discord returned an invalid message response; retaining cached updates.')
            return
        end

        local normalizedMessages = normalizeDiscordMessages(messages)

        if #messages > 0 and #normalizedMessages == 0 then
            if not discordContentWarningShown then
                print('[loadscreen] Discord granted channel access but stripped message content. Retoggle Message Content Intent and allow time for Discord to propagate it.')
                discordContentWarningShown = true
            end
        else
            discordContentWarningShown = false
        end

        discordUpdates = normalizedMessages
    end, 'GET', '', {
        ['Authorization'] = 'Bot ' .. token,
        ['User-Agent'] = 'PhoenixProtocolLoadscreen/1.1'
    })
end

local function buildLoadscreenData()
    local info = {}

    for _, field in ipairs(Config.serverConvars) do
        local value = GetConvar(field.name, '')

        if value ~= '' then
            info[#info + 1] = {
                name = field.name,
                value = value,
                link = field.link == true
            }
        end
    end

    return {
        serverName = getFirstConvar(Config.serverNameConvars),
        serverDescription = GetConvar(Config.serverDescriptionConvar, ''),
        rules = Config.serverRules,
        info = info,
        updates = discordUpdates,
        images = getSlideshowImages()
    }
end

CreateThread(function()
    while true do
        fetchDiscordUpdates()

        local refreshSeconds = GetConvarInt(Config.discordUpdates.refreshSecondsConvar, 60)
        refreshSeconds = math.max(refreshSeconds, 30)
        Wait(refreshSeconds * 1000)
    end
end)

AddEventHandler('playerConnecting', function(_, _, deferrals)
    deferrals.handover({
        loadscreen = buildLoadscreenData()
    })
end)
