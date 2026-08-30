fx_version 'cerulean'
game 'gta5'

author 'Ray'
description 'Phoenix Protocol loading screen'
version '1.1.0'

loadscreen 'index.html'
loadscreen_cursor 'yes'

server_scripts {
    'shared/config.lua',
    'server.lua'
}

files {
    'index.html',
    'style.css',
    'script.js',
    'images/*',
    'images/logo/*'
}
