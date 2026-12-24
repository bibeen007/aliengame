#ifndef WEB_BLASTER_H
#define WEB_BLASTER_H

#include "shield.h"
#include "economy.h"

namespace Blaster
{
constexpr int Damage = 20, FriendlyDamage = 0, TargetHP = Economy::MaxHP;
constexpr int Capacity = Economy::BlasterMax, InitialAmmo = Capacity;
constexpr int IntervalMs = 350, LifetimeMs = 900;
constexpr int Interval = Shield::Ticks(IntervalMs);
constexpr float Speed = 2000, Range = 1440, Radius = 4, Muzzle = 48, Push = 1.6f;
constexpr float Spread = 0, Gravity = 0, Recoil = 0;
static_assert(InitialAmmo <= Capacity && Speed > 0 && Range > 0 && LifetimeMs > 0, "Invalid blaster tuning");
static_assert(Spread == 0 && Gravity == 0 && Recoil == 0, "Straight flight independent of shooter");

template<int Start, int Max, int Cooldown>
struct CMagazine
{
	int m_Ammo = Start, m_Wait = 0;
	bool m_Held = false, m_Empty = false;

	void Supply(int Count)
	{
		m_Ammo += clamp(Count, 0, Max - m_Ammo);
	}

	bool Tick(bool Held, bool Enabled)
	{
		if(m_Wait) --m_Wait;
		const bool Pressed = Held && !m_Held;
		m_Held = Held; // Consume rejected edges even during defense and weapon changes.
		m_Empty = Pressed && Enabled && !m_Wait && !m_Ammo;
		if(!Pressed || !Enabled || m_Wait || !m_Ammo) return false;
		--m_Ammo;
		m_Wait = Cooldown;
		return true;
	}
};

using CWeapon = CMagazine<InitialAmmo, Capacity, Interval>;

// Sweep a disc against the nearby solid tiles. Entry through a flat edge
// or around a corner can occur between samples, even for a grazing shot.
inline float TerrainTime(const CCollision &Map, vec2 A, vec2 B, float R = Radius, vec2 *pNormal = nullptr)
{
	const vec2 D = B - A;
	float First = 2;
	for(int y = int(floorf((minimum(A.y, B.y) - R) / 32)); y <= int(floorf((maximum(A.y, B.y) + R) / 32)); ++y)
	for(int x = int(floorf((minimum(A.x, B.x) - R) / 32)); x <= int(floorf((maximum(A.x, B.x) + R) / 32)); ++x)
	{
		const vec2 Lo(x * 32, y * 32), Hi = Lo + vec2(32, 32);
		if(!Map.CheckPoint(Lo.x + 16, Lo.y + 16)) continue;
		const vec2 Nearest(clamp(A.x, Lo.x, Hi.x), clamp(A.y, Lo.y, Hi.y));
		if(distance(A, Nearest) <= R)
		{
			if(pNormal) *pNormal = A != Nearest ? normalize(A - Nearest) : vec2(0, -1);
			return 0;
		}
		const float Before = First;
		auto Edge = [&](float Start, float Delta, float Plane, float Other, float Slope, float Min, float Max) {
			if(!Delta) return;
			const float T = (Plane - Start) / Delta;
			if(T >= 0 && T <= 1 && T < First && Other + Slope * T >= Min && Other + Slope * T <= Max)
				First = T;
		};
		Edge(A.x, D.x, D.x > 0 ? Lo.x - R : Hi.x + R, A.y, D.y, Lo.y, Hi.y);
		Edge(A.y, D.y, D.y > 0 ? Lo.y - R : Hi.y + R, A.x, D.x, Lo.x, Hi.x);
		for(int i = 0; i < 4; ++i)
		{
			const vec2 Corner(i & 1 ? Hi.x : Lo.x, i & 2 ? Hi.y : Lo.y);
			First = minimum(First, Shield::Entry(A - Corner, B - Corner, R));
		}
		if(pNormal && First < Before)
		{
			const vec2 P = A + D * First;
			*pNormal = normalize(P - vec2(clamp(P.x, Lo.x, Hi.x), clamp(P.y, Lo.y, Hi.y)));
		}
	}
	return First;
}
}
#endif
