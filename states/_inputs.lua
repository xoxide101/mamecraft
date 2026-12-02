-- Reports the game's real input bindings (what MAME maps each control to) so the page can show them.
local frames = 0
local sent = false
local function esc(s)
  s = tostring(s or "")
  return (s:gsub('[%c"\\]', function(c)
    if c == '"' then return '\\"' elseif c == "\\" then return "\\\\" else return string.format("\\u%04x", c:byte()) end
  end))
end
local function dump()
  local m = manager.machine
  local rows = {}
  local ok = pcall(function()
    for tag, port in pairs(m.ioport.ports) do
      for fname, field in pairs(port.fields) do
        local en = true
        pcall(function() en = field.enabled end)
        if en then
          local seq, dseq = "", ""
          pcall(function() seq = m.input:seq_name(field:input_seq("standard")) end)
          pcall(function() dseq = m.input:seq_name(field:default_input_seq("standard")) end)
          local cls, player, analog = "", 0, false
          pcall(function() cls = field.type_class end)
          pcall(function() player = field.player end)
          pcall(function() analog = field.is_analog end)
          if true then
            rows[#rows + 1] = string.format('{"n":"%s","c":"%s","p":%d,"a":%s,"k":"%s","d":"%s"}',
              esc(field.name), esc(cls), tonumber(player) or 0, analog and "true" or "false", esc(seq), esc(dseq))
          end
        end
      end
    end
  end)
  print("CRAFTIN [" .. table.concat(rows, ",") .. "]")
end
emu.register_frame_done(function()
  frames = frames + 1
  if not sent and frames == 180 then sent = true; dump() end
end)
