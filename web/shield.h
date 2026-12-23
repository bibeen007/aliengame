#ifndef WEB_SHIELD_H
#define WEB_SHIELD_H

#include <game/gamecore.h>

// Simulation policy, in world units and milliseconds. Shared by WASM and
// native tests. The renderer reads the same values via defense().
namespace Shield
{
constexpr float Angle = 120.0f;
constexpr float Radius = 40.0f;
constexpr float CenterOffset = 0.0f;
constexpr float GroundPenalty = 0.50f;
constexpr float EasePerTick = 0.5f;
constexpr int ActiveMs = 3000, CooldownMs = 10000;
constexpr int Ticks(int Ms) { return (Ms * SERVER_TICK_SPEED + 999) / 1000; }
constexpr int AttackDelayMs = 150;
constexpr int RaiseMs = 120, FadeMs = 80, ImpactMs = 140;
constexpr float HalfAngle = Angle * 3.14159265f / 360.0f;
static_assert(Angle > 0 && Angle <= 180 && Radius > 0, "Frontal shield only");

enum class EAttack { PROJECTILE, HOOK, AREA };
enum class EResponse { PASS, ABSORB, RETRACT };
constexpr EResponse Response(EAttack Attack)
{
	return Attack == EAttack::HOOK ? EResponse::RETRACT :
		Attack == EAttack::PROJECTILE ? EResponse::ABSORB : EResponse::PASS;
}

enum class EPhase { READY, ACTIVE, COOLDOWN };

struct CGuard
{
	EPhase m_Phase = EPhase::READY;
	int m_Remaining = 0;
	int m_AttackLock = 0;
	bool m_Held = false;
	vec2 m_Aim = vec2(1, 0);

	bool Active() const { return m_Phase == EPhase::ACTIVE; }
	bool CanAttack() const { return !Active() && !m_AttackLock; }

	void Lower()
	{
		if(!Active()) return;
		m_Phase = EPhase::COOLDOWN;
		m_Remaining = Ticks(CooldownMs);
		m_AttackLock = Ticks(AttackDelayMs);
	}

	// Exactly one update per simulation step, including while input is locked.
	void Update(bool Held, vec2 Aim)
	{
		const bool Pressed = Held && !m_Held;
		m_Held = Held;
		m_Aim = Aim;
		if(m_AttackLock) --m_AttackLock;
		if(m_Remaining) --m_Remaining;
		if(Active() && (!Held || !m_Remaining))
			Lower();
		if(m_Phase == EPhase::COOLDOWN && !m_Remaining)
			m_Phase = EPhase::READY;
		if(m_Phase == EPhase::READY && Pressed)
		{
			m_Phase = EPhase::ACTIVE;
			m_Remaining = Ticks(ActiveMs);
		}
	}
};

// First entry only. An outgoing shot cannot be caught at the far side.
// Return a segment fraction, or 2 for a miss. Work in the moving target frame.
inline float Entry(vec2 From, vec2 To, float R)
{
	const vec2 D = To - From;
	const float A = dot(D, D), B = dot(From, D), C = dot(From, From) - R * R;
	const float Disc = B * B - A * C;
	if(C < 0 || B >= 0 || A == 0 || Disc < 0)
		return 2;
	const float T = C / (-B + sqrtf(Disc));
	return T <= 1 ? T : 2;
}

struct CContact
{
	float m_Time = 2;
	EResponse m_Response = EResponse::PASS;
	int m_Target = -1;

	// Submit all potential shields and bodies to the same earliest-hit query.
	// A wall may pre-limit m_Time. Area damage is a separate resolution pass.
	void Consider(int Id, const CGuard &Guard, vec2 From, vec2 To, float BodyRadius, EAttack Attack)
	{
		if(Response(Attack) == EResponse::PASS)
			return;
		if(Guard.Active())
		{
			const vec2 Offset = Guard.m_Aim * CenterOffset;
			const float T = Entry(From - Offset, To - Offset, Radius);
			if(T < m_Time && dot(From - Offset + (To - From) * T, Guard.m_Aim) >= Radius * cosf(HalfAngle) - 0.0001f)
			{
				m_Time = T;
				m_Response = Response(Attack);
				m_Target = Id;
			}
		}
		const float T = dot(From, From) <= BodyRadius * BodyRadius ? 0 : Entry(From, To, BodyRadius);
		if(T < m_Time)
		{
			m_Time = T;
			m_Response = EResponse::PASS;
			m_Target = Id;
		}
	}
};
}
#endif
