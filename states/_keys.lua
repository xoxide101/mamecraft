-- Keyboard mode helper: types text into machines that have a keyboard (MAME "natural keyboard").
-- The page writes characters to /post.txt (posted, then deleted) and "1" or "0" to /nat.txt (natural keyboard on or off).
local frames = 0
local announced = false
local function take(path)
  local f = io.open(path, "rb")
  if not f then return nil end
  local text = f:read("*a")
  f:close()
  os.remove(path)
  return text
end
emu.register_frame_done(function()
  frames = frames + 1
  local nk = manager.machine.natkeyboard
  if not announced and frames > 30 then
    announced = true
    print("CRAFTNK " .. (nk.can_post and "1" or "0"))
  end
  local nat = take("/nat.txt")
  if nat and #nat > 0 then nk.in_use = (nat:sub(1, 1) == "1") end
  local text = take("/post.txt")
  if text and #text > 0 and nk.can_post then nk:post(text) end
end)

