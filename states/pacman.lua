-- Sends Pac-Man's memory to the page as text lines ("CRAFT {json}") about 15 times a second.
local mem = manager.machine.devices[":maincpu"].spaces["program"]
local shares = manager.machine.memory.shares
local sp1, sp2 = shares[":spriteram"], shares[":spriteram2"]
local n = 0
local function hex(a, len)
  local t = {}
  for i = 0, len - 1 do t[#t + 1] = string.format("%02x", mem:read_u8(a + i)) end
  return table.concat(t)
end
local function shex(s, len)
  local t = {}
  for i = 0, len - 1 do t[#t + 1] = string.format("%02x", s:read_u8(i)) end
  return table.concat(t)
end
emu.register_frame_done(function()
  n = n + 1
  if n % 2 ~= 0 then return end
  print(string.format('CRAFT {"frame":%d,"vram":"%s","sprxy":"%s","sprcode":"%s","score":"%s","lives":%d,"level":%d,"credits":%d}',
    n, hex(0x4000, 0x400), shex(sp2, 16), shex(sp1, 16), hex(0x4e80, 4),
    mem:read_u8(0x4e14), mem:read_u8(0x4e13), mem:read_u8(0x4e6e)))
end)
