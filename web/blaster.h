#ifndef WEB_BLASTER_H
#define WEB_BLASTER_H

#include "shield.h"

namespace Blaster
{
constexpr int Damage = 20, FriendlyDamage = 0, TargetHP = 100;
constexpr int Capacity = 8, InitialAmmo = 8;
constexpr int IntervalMs = 350, LifetimeMs = 900;
constexpr int Interval = Shield::Ticks(IntervalMs);
constexpr float Speed = 2000, Range = 1440, Radius = 4, Muzzle = 48, Push = 1.6f;
constexpr float Spread = 0, Gravity = 0, Recoil = 0;
static_assert(InitialAmmo <= Capacity && Speed > 0 && Range > 0 && LifetimeMs > 0, "Invalid blaster tuning");
static_assert(Spread == 0 && Gravity == 0 && Recoil == 0, "Straight flight independent of shooter");

struct CWeapon
{
	int m_Ammo = InitialAmmo, m_Wait = 0;
	bool m_Held = false, m_Empty = false;

	void Supply(int Count)
	{
		m_Ammo += clamp(Count, 0, Capacity - m_Ammo);
	}

	bool Tick(bool Held, bool Enabled)
	{
		if(m_Wait) --m_Wait;
		const bool Pressed = Held && !m_Held;
		m_Held = Held; // Consume rejected edges even during defense and weapon changes.
		m_Empty = Pressed && Enabled && !m_Wait && !m_Ammo;
		if(!Pressed || !Enabled || m_Wait || !m_Ammo) return false;
		--m_Ammo;
		m_Wait = Interval;
		return true;
	}
};

// Sweep a disc against the nearby solid tiles. Entry through a flat edge
// or around a corner can occur between samples, even for a grazing shot.
inline float TerrainTime(const CCollision &Map, vec2 A, vec2 B)
{
	const vec2 D = B - A;
	float First = 2;
	for(int y = int(floorf((minimum(A.y, B.y) - Radius) / 32)); y <= int(floorf((maximum(A.y, B.y) + Radius) / 32)); ++y)
	for(int x = int(floorf((minimum(A.x, B.x) - Radius) / 32)); x <= int(floorf((maximum(A.x, B.x) + Radius) / 32)); ++x)
	{
		const vec2 Lo(x * 32, y * 32), Hi = Lo + vec2(32, 32);
		if(!Map.CheckPoint(Lo.x + 16, Lo.y + 16)) continue;
		const vec2 Nearest(clamp(A.x, Lo.x, Hi.x), clamp(A.y, Lo.y, Hi.y));
		if(distance(A, Nearest) <= Radius) return 0;
		auto Edge = [&](float Start, float Delta, float Plane, float Other, float Slope, float Min, float Max) {
			if(!Delta) return;
			const float T = (Plane - Start) / Delta;
			if(T >= 0 && T <= 1 && T < First && Other + Slope * T >= Min && Other + Slope * T <= Max)
				First = T;
		};
		Edge(A.x, D.x, D.x > 0 ? Lo.x - Radius : Hi.x + Radius, A.y, D.y, Lo.y, Hi.y);
		Edge(A.y, D.y, D.y > 0 ? Lo.y - Radius : Hi.y + Radius, A.x, D.x, Lo.x, Hi.x);
		for(int i = 0; i < 4; ++i)
		{
			const vec2 Corner(i & 1 ? Hi.x : Lo.x, i & 2 ? Hi.y : Lo.y);
			First = minimum(First, Shield::Entry(A - Corner, B - Corner, Radius));
		}
	}
	return First;
}
}
#endif
