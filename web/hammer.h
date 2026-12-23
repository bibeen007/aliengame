#ifndef WEB_HAMMER_H
#define WEB_HAMMER_H

#include "shield.h"

// All distances in world units, velocity in units per 20 ms tick.
// The attack has no damage, ammunition, stun or status effect.
namespace Hammer
{
constexpr int Interval = Shield::Ticks(800);
// First simulation boundary at or after 50 ms wind-up + 80 ms sweep.
constexpr int ContactTick = Shield::Ticks(130);
constexpr float Reach = 64.0f;
constexpr float HeadRadius = 18.0f;
constexpr float Power = 38.0f;
constexpr float MomentumScale = 0.65f;
constexpr float MaxBonus = 14.0f;
constexpr float LaunchLift = 11.0f;
constexpr float ShieldScale = 0.5f;
constexpr float MaxSpeed = 68.0f;

struct CSwing
{
	int m_Left = 0;
	vec2 m_Aim = vec2(1, 0);

	bool Tick(bool Attack, const Shield::CGuard &Guard, vec2 Aim)
	{
		if(m_Left) --m_Left;
		if(!Attack || !Guard.CanAttack() || m_Left) return false;
		m_Aim = Aim;
		m_Left = Interval;
		return true;
	}
};

struct CHit
{
	bool m_Hit = false, m_Blocked = false;
	vec2 m_Point = vec2(0, 0), m_Local = vec2(0, 0), m_Impulse = vec2(0, 0);
};

// Team-neutral. Run once per candidate from the same attack snapshot.
// Sweep the gum head along the aim ray and check visibility to the body.
inline CHit Strike(const CCharacterCore &Source, CCharacterCore &Target,
	const Shield::CGuard &Guard, vec2 Aim, const CCollision &Map)
{
	CHit Hit;
	const vec2 From = Source.m_Pos;
	const vec2 Delta = Target.m_Pos - From;
	const float Forward = dot(Delta, Aim);
	if(&Source == &Target || Forward <= 0) return Hit;
	const vec2 Head = From + Aim * minimum(Forward, Reach);
	if(distance(Head, Target.m_Pos) > HeadRadius + Target.PHYS_SIZE / 2 ||
		Map.IntersectLine(From, Target.m_Pos, nullptr, nullptr) ||
		Map.IntersectLine(From, Head, nullptr, nullptr))
		return Hit;

	Hit.m_Hit = true;
	const vec2 Normal = normalize(Delta);
	const vec2 Center = Target.m_Pos + Guard.m_Aim * Shield::CenterOffset;
	// Test the forward sweep against the very same arc as a projectile.
	// Inside the radius use the contact normal, never an exit on the far side.
	const vec2 Relative = From - Center;
	vec2 Contact = -Normal * Shield::Radius;
	if(Guard.Active() && length(Relative) > Shield::Radius)
	{
		const vec2 End = Relative + Aim * (Reach + HeadRadius);
		const float T = Shield::Entry(Relative, End, Shield::Radius);
		if(T <= 1) Contact = Relative + (End - Relative) * T;
	}
	Hit.m_Blocked = Guard.Active() &&
		dot(Contact, Guard.m_Aim) >= Shield::Radius * cosf(Shield::HalfAngle) - 0.0001f;
	Hit.m_Point = Hit.m_Blocked ? Center + Contact : Target.m_Pos - Normal * (Target.PHYS_SIZE / 2);
	Hit.m_Local = Hit.m_Point - Target.m_Pos;
	const float Bonus = clamp(dot(Source.m_Vel, Aim) * MomentumScale, 0.0f, MaxBonus);
	// A grazing strike needs clearance to escape the 50% ground friction.
	// No lift for vertical attacks or for a target already in flight.
	const vec2 Foot(Target.PHYS_SIZE / 2, Target.PHYS_SIZE / 2 + 5);
	const bool Ground = Map.CheckPoint(Target.m_Pos + Foot) ||
		Map.CheckPoint(Target.m_Pos + vec2(-Foot.x, Foot.y));
	const float Lift = Ground ? LaunchLift * Aim.x * Aim.x : 0;
	Hit.m_Impulse = (Aim * (Power + Bonus) - vec2(0, Lift)) * (Hit.m_Blocked ? ShieldScale : 1.0f);
	const vec2 Next = Target.m_Vel + Hit.m_Impulse;
	Target.m_Vel = length(Next) > MaxSpeed ? normalize(Next) * MaxSpeed : Next;
	return Hit;
}
}
#endif
