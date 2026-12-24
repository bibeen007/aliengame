#ifndef WEB_LAUNCHER_H
#define WEB_LAUNCHER_H

#include "blaster.h"
#include "hammer.h"
#include "rope.h"

// Positions in map units, launch speed in units/s, gravity in units/s².
// Character impulses, like Hammer::Power, are in units per simulation step.
namespace Bubble
{
constexpr int Capacity = Economy::LauncherMax, InitialAmmo = Capacity, IntervalMs = 1000;
constexpr int FuseMs = 2000, WarningMs = 400, FlightMs = 3000;
constexpr int Interval = Shield::Ticks(IntervalMs), Fuse = Shield::Ticks(FuseMs);
constexpr int Flight = Shield::Ticks(FlightMs), Warning = Shield::Ticks(WarningMs);
constexpr int Slots = 1 + (Flight + Fuse) / Interval;
constexpr float Speed = 920, Gravity = 1250, Muzzle = 58, Radius = 8;
constexpr float BlastRadius = 144, FullRadius = 22, Power = 28;
constexpr int Damage = 30, AllyDamage = 0, SelfDamage = 0;
constexpr float AllyScale = 1, SelfScale = 1, GuardScale = .5f;
constexpr float DamageExponent = 1.3f, PushExponent = 1.0f;
static_assert(InitialAmmo <= Capacity && Warning < Fuse && Flight > 0 && Interval > 0, "Bubble timing");
static_assert(FullRadius < BlastRadius && Power < Hammer::Power && Power < Rope::TensionLimit, "Bubble force");
using CWeapon = Blaster::CMagazine<InitialAmmo, Capacity, Interval>;

enum EPhase { FREE, FLYING, STUCK, BURST, BLOCKED };
struct CBomb
{
	EPhase m_Phase = FREE;
	int m_Age = 0;
	vec2 m_Pos = vec2(0, 0), m_Dir = vec2(0, 0), m_Normal = vec2(0, 0);

	// Consume terminal states on the following tick, never in the renderer.
	void Advance(const CCollision &Map, const Shield::CGuard &Guard, bool Enemy,
		vec2 Previous, vec2 Current, float BodyRadius,
		void (*Trace)(Shield::CContact &,vec2,vec2,float,Shield::EAttack)=nullptr)
	{
		if(m_Phase == STUCK)
		{
			if(++m_Age >= Fuse) m_Phase = BURST;
			return;
		}
		if(m_Phase != FLYING) return;
		const vec2 A = m_Pos;
		// First sweep covers the entire barrel. Then integrate the parabola
		// with the exact midpoint velocity of each fixed time interval.
		const float Dt = 1.0f / SERVER_TICK_SPEED;
		const vec2 B = !m_Age ? A + m_Dir * Muzzle :
			A + m_Dir * (Speed * Dt) + vec2(0, Gravity * (m_Age - .5f) * Dt * Dt);
		Shield::CContact Hit;
		Hit.m_Time = Blaster::TerrainTime(Map, A, B, Radius, &m_Normal);
		if(Trace) Trace(Hit,A,B,BodyRadius+Radius,Shield::EAttack::PROJECTILE);
		if(Enemy)
			Hit.Consider(1, Guard, A - Previous, B - Current, BodyRadius + Radius, Shield::EAttack::PROJECTILE);
		if(Hit.m_Time <= 1)
		{
			m_Pos = A + (B - A) * Hit.m_Time;
			m_Age = 0;
			if(Hit.m_Target < 0) m_Phase = STUCK;
			else m_Phase = Hit.m_Response == Shield::EResponse::ABSORB ? BLOCKED : BURST;
			return;
		}
		m_Pos = B;
		if(++m_Age > Flight) m_Phase = BURST;
	}
};

struct CEffect
{
	int m_Damage = 0;
	float m_Push = 0;
	bool m_Blocked = false;
};

// The same radial pass handles direct hits, surface fuses and air bursts.
// No contact damage is applied separately.
inline CEffect Apply(const CBomb &Bomb, CCharacterCore &Target, const Shield::CGuard &Guard,
	const CCollision &Map, int MaxDamage, float Scale, bool Tethered = false)
{
	const vec2 Delta = Target.m_Pos - Bomb.m_Pos;
	const float Dist = length(Delta);
	if(Dist >= BlastRadius || Map.IntersectLine(Bomb.m_Pos, Target.m_Pos, nullptr, nullptr))
		return {};
	const vec2 Dir = Dist > .001f ? Delta / Dist : -Bomb.m_Dir;
	const bool Block = Guard.Active() && dot(-Dir, Guard.m_Aim) >= cosf(Shield::HalfAngle) - .0001f;
	const float Weight = minimum(1.0f, (BlastRadius - Dist) / (BlastRadius - FullRadius));
	const int Points = Block ? 0 : round_to_int(MaxDamage * powf(Weight, DamageExponent));
	const float Force = Power * Scale * powf(Weight, PushExponent) * (Block ? GuardScale : 1);
	const vec2 Before = Target.m_Vel;
	vec2 Next = Before + Dir * Force;
	// Limit new energy, never truncate existing momentum solely for being fast.
	// Leave room for the winch to correct a taut rope on the following step.
	const float Safe = Tethered ? Rope::TensionLimit - Rope::InRate - 1 : Hammer::MaxSpeed;
	const float Limit = maximum(length(Before), Safe);
	if(length(Next) > Limit) Next = normalize(Next) * Limit;
	Target.m_Vel = Next;
	return {Points, length(Next - Before), Block};
}
}
#endif
