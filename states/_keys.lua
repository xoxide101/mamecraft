-- Keyboard mode helper: types text into machines that have a keyboard (MAME "natural keyboard").
-- The page writes characters to /post.txt; this script posts them and deletes the file.
local frames = 0
local announced = false
emu.register_frame_done(function()
  frames = frames + 1
  local nk = manager.machine.natkeyboard
  if not announced and frames > 30 then
    announced = true
    print("CRAFTNK " .. ((nk.in_use and nk.can_post) and "1" or "0"))
  end
  local f = io.open("/post.txt", "rb")
  if f then
    local text = f:read("*a")
    f:close()
    os.remove("/post.txt")
    if text and #text > 0 and nk.can_post then nk:post(text) end
  end
end)
