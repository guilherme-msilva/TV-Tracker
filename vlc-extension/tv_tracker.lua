-- TV Tracker — VLC Lua Extension
-- Não precisa de Python nem script em segundo plano!
-- Edite SERVER_URL e API_TOKEN abaixo e copie para:
--   Windows: %APPDATA%\vlc\lua\extensions\tv_tracker.lua
--   (ou C:\Program Files\VideoLAN\VLC\lua\extensions\tv_tracker.lua)

local SERVER_URL = "https://tv.no-ip.org"
local API_TOKEN  = "COLE_SEU_TOKEN_AQUI"

local dlg = nil
local info_label = nil
local last_item = nil
local scrobbled = {}

function descriptor()
    return {
        title = "TV Tracker",
        version = "1.1",
        author = "TV Tracker",
        shortdesc = "Marcar episódio no TV Tracker",
        description = "Extrai série, temporada e episódio do arquivo atual e abre a URL de confirmação no navegador (manual ou automático ao terminar).",
        capabilities = { "input-listener" }
    }
end

local function url_encode(str)
    if not str then return "" end
    str = string.gsub(str, "\n", "\r\n")
    str = string.gsub(str, "([^%w %-%_%.%~])", function(c)
        return string.format("%%%02X", string.byte(c))
    end)
    str = string.gsub(str, " ", "%%20")
    return str
end

local function parse_current_item()
    local item = vlc.input.item()
    if not item then return nil end

    local name = item:name() or ""
    -- Remove extension
    name = name:gsub("%.[^%.]+$", "")
    -- Normalize dots/underscores to spaces
    local clean = name:gsub("[%._]", " ")

    -- Match S01E02 or 1x02
    local title, s, e = clean:match("^(.-)%s+[sS](%d+)[eE](%d+)")
    if not title then
        title, s, e = clean:match("^(.-)%s+(%d+)[xX](%d+)")
    end
    if not title then
        return nil, clean
    end

    title = title:gsub("%s*%(%d%d%d%d%)%s*$", "")
    title = title:gsub("%s+%-%s*$", "")
    title = title:gsub("^%s+", ""):gsub("%s+$", "")

    return {
        title = title,
        season = tonumber(s),
        episode = tonumber(e),
    }, clean
end

local function open_url(url)
    local sep = package.config:sub(1, 1)
    if sep == "\\" then
        -- Windows
        os.execute('start "" "' .. url .. '"')
    else
        os.execute('xdg-open "' .. url .. '" >/dev/null 2>&1 || open "' .. url .. '" >/dev/null 2>&1 &')
    end
end

local function scrobble_item(parsed)
    if not parsed then return end
    local key = parsed.title:lower() .. "|" .. parsed.season .. "|" .. parsed.episode
    if scrobbled[key] then return end
    scrobbled[key] = true

    local url = string.format(
        "%s/api/episodes/scrobble?token=%s&title=%s&season=%d&episode=%d",
        SERVER_URL:gsub("/+$", ""),
        url_encode(API_TOKEN),
        url_encode(parsed.title),
        parsed.season,
        parsed.episode
    )
    open_url(url)
    if info_label then
        info_label:set_text(string.format("Enviado: %s — T%02dE%02d", parsed.title, parsed.season, parsed.episode))
    end
end

local function scrobble_now()
    local parsed, raw = parse_current_item()
    if not parsed then
        if info_label then
            info_label:set_text("Não consegui detectar T/E em: " .. (raw or "nenhum arquivo"))
        end
        return
    end
    scrobble_item(parsed)
end

function input_changed()
    -- When the previous episode ends (or switches to the next file), auto-scrobble it
    local current = parse_current_item()
    if last_item then
        local same = current
            and current.title == last_item.title
            and current.season == last_item.season
            and current.episode == last_item.episode
        if not same then
            scrobble_item(last_item)
        end
    end
    last_item = current
    if info_label and current then
        info_label:set_text(string.format("Assistindo: %s — T%02dE%02d", current.title, current.season, current.episode))
    end
end

function activate()
    last_item = parse_current_item()
    dlg = vlc.dialog("TV Tracker")
    local raw = nil
    if not last_item then
        _, raw = parse_current_item()
    end
    local initial = last_item
        and string.format("Assistindo: %s — T%02dE%02d (auto ao terminar)", last_item.title, last_item.season, last_item.episode)
        or ("Arquivo: " .. (raw or "nenhum vídeo tocando"))

    info_label = dlg:add_label(initial, 1, 1, 2, 1)
    dlg:add_button("Marcar agora", scrobble_now, 1, 2, 1, 1)
    dlg:add_button("Desativar", function() vlc.deactivate() end, 2, 2, 1, 1)
end

function deactivate()
    if dlg then
        dlg:delete()
        dlg = nil
    end
end

function close()
    vlc.deactivate()
end
