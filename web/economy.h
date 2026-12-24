#pragma once
namespace Economy
{
enum { HEALTH, PELLETS, BUBBLE };
constexpr int MaxHP = 100, BlasterMax = 8, LauncherMax = 3;
constexpr int RespawnMs = 4000;
struct CRule { int m_Max, m_Add, m_DelayMs; };
constexpr CRule Rules[] = {{MaxHP,25,15000}, {BlasterMax,4,10000}, {LauncherMax,1,15000}};
struct CSpot { int m_Type, m_X, m_Y; };
// Alien Outpost, tile centres (zero based).
constexpr CSpot Outpost[] = {
	{HEALTH,130,70}, {HEALTH,139,70},
	{PELLETS,124,72}, {PELLETS,145,72},
	{BUBBLE,120,58}, {BUBBLE,149,58}
};
constexpr int Count = sizeof(Outpost)/sizeof(CSpot);
}
