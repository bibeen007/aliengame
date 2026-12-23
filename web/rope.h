#ifndef WEB_ROPE_H
#define WEB_ROPE_H

#include <game/gamecore.h>

// All distances in world units; rates are per 50 Hz simulation tick.
namespace Rope
{
constexpr float Minimum = 32.0f;
constexpr float Maximum = 380.0f;
constexpr float InRate = 4.0f;
constexpr float OutRate = 5.0f;
constexpr float CorrectionLimit = 32.0f; // One tile per tick.
constexpr float TensionLimit = 32.0f; // Maximum change in velocity per tick.
constexpr float SpeedLimit = 36.0f;
constexpr float TangentGainLimit = 0.5f;
constexpr float Damping = 0.003f;
constexpr float AirSpeed = 10.0f;
constexpr float AirAcceleration = 0.60f;
constexpr float GridTolerance = 0.71f; // Core rounds both coordinates to unit pixels.
constexpr float AnchorTolerance = 2.0f;

inline float InitialLength(float Distance)
{
	return clamp(Distance, Minimum, Maximum);
}

struct CLine
{
	float m_Length = 0;
	float m_Tension = 0;
	vec2 m_OpenEnd = vec2(0, 0);

	void Clear() { m_Length = m_Tension = 0; }

	bool Taut(const CCharacterCore &Player) const
	{
		return m_Length > 0 && distance(Player.m_Pos, Player.m_HookPos) >= m_Length - GridTolerance;
	}

	void Release(CCharacterCore &Player)
	{
		Player.m_HookState = HOOK_RETRACT_START;
		Player.m_HookedPlayer = -1;
		Clear();
	}

	void Prepare(CCharacterCore &Player, CCollision &Map, int Reel)
	{
		m_Tension = 0;
		if(Player.m_HookState != HOOK_GRABBED || Player.m_HookedPlayer != -1)
		{
			Clear();
			return;
		}
		if(!m_Length)
		{
			// Use the same grid anchor the core will serialize at the end of this tick.
			Player.m_HookPos = vec2(round_to_int(Player.m_HookPos.x), round_to_int(Player.m_HookPos.y));
			// Test visibility up to the free side of the tile. A grazing
			// cable can otherwise hit the anchor's own wall several pixels early.
			Map.IntersectLine(Player.m_Pos, Player.m_HookPos, nullptr, &m_OpenEnd);
			m_Length = InitialLength(distance(Player.m_Pos, Player.m_HookPos));
		}
		else if(Reel < 0)
			m_Length = maximum(Minimum, m_Length - InRate);
		else if(Reel > 0)
			m_Length = minimum(Maximum, m_Length + OutRate);
	}

	// Constrain the collision-resolved free step. Never overwrite position with
	// an unchecked projection. A blocked cable retracts instead of wrapping.
	void Solve(CCharacterCore &Player, CCollision &Map, vec2 Previous)
	{
		if(!m_Length) return;
		const vec2 Anchor = Player.m_HookPos;
		vec2 Obstacle;
		if(Map.IntersectLine(Player.m_Pos, m_OpenEnd, &Obstacle, nullptr) &&
			distance(Obstacle, Anchor) > AnchorTolerance)
		{
			Release(Player);
			return;
		}

		const vec2 Delta = Player.m_Pos - Anchor;
		const float Dist = length(Delta);
		if(Dist <= m_Length) return; // Slack never pushes or pulls.
		const float Excess = Dist - m_Length;
		if(Excess > CorrectionLimit)
		{
			Release(Player);
			return;
		}

		const vec2 Normal = Delta / Dist;
		const vec2 Size(Player.PHYS_SIZE, Player.PHYS_SIZE);
		vec2 Correction = -Normal * Excess;
		bool Death = false;
		vec2 Constrained = Player.m_Pos;
		Map.MoveBox(&Constrained, &Correction, Size, 0, &Death);
		if(distance(Constrained, Anchor) > m_Length + GridTolerance)
		{
			Release(Player);
			return;
		}

		// Transport tangential speed to the new tangent. A shorter lever arm
		// conserves angular momentum, with bounded work from the winch.
		const vec2 Start = Previous - Anchor;
		const float R = length(Start);
		if(R < 0.001f) return;
		const vec2 V = Player.m_Vel;
		const float Tangent = dot(V, vec2(-Start.y, Start.x) / R);
		const float Change = R - m_Length;
		const float Gain = fabsf(Change) <= GridTolerance ? 0 : Change / m_Length;
		const float Spin = Tangent + sign(Tangent) * minimum(TangentGainLimit, fabsf(Tangent) * Gain);
		const float Radial = clamp(m_Length - R, -InRate, OutRate);
		const float Allowed = fabsf(Radial) <= GridTolerance ? 0 : Radial;
		const float Along = minimum(dot(V, Normal), Allowed);
		vec2 Next = vec2(-Normal.y, Normal.x) * (Spin * (1 - Damping)) + Normal * Along;
		const float Speed = length(Next);
		if(Speed > SpeedLimit) Next *= SpeedLimit / Speed;
		m_Tension = length(Next - V);
		if(m_Tension > TensionLimit)
		{
			Release(Player);
			return;
		}
		Player.m_Pos = Constrained;
		Player.m_Death |= Death;
		Player.m_Vel = Next;
	}
};
}
#endif
