#ifndef WEB_ROPE_H
#define WEB_ROPE_H

#include "wrapping.h"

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


inline float InitialLength(float Distance)
{
	return clamp(Distance, Minimum, Maximum);
}

struct CLine : CPath
{
	float m_Length = 0;
	float m_Tension = 0;
	float m_BeforeReel = 0;
	vec2 Center(const CCharacterCore &P) const { return m_Count ? Pivot() : P.m_HookPos; }
	float Used(const CCharacterCore &P) const { return Fixed() + distance(P.m_Pos,Center(P)); }

	void Clear() { m_Count = 0; m_Length = m_Tension = 0; }

	bool Taut(const CCharacterCore &Player) const
	{
		return m_Length > 0 && Used(Player) >= m_Length - GridTolerance;
	}

	void Prepare(CCharacterCore &Player, CCollision &Map, int Reel)
	{
		m_Tension = 0;
		m_BeforeReel = m_Length;
		if(Player.m_HookState != HOOK_GRABBED || Player.m_HookedPlayer != -1)
		{
			Clear();
			return;
		}
		if(!m_Length)
		{
			// Use the same grid anchor the core will serialize at the end of this tick.
			Player.m_HookPos = vec2(round_to_int(Player.m_HookPos.x), round_to_int(Player.m_HookPos.y));
			Attach(Map,Player.m_HookPos,Player.m_Pos);
			m_Length = InitialLength(distance(Player.m_Pos, Player.m_HookPos));
		}
		else if(Reel < 0)
			m_Length = maximum(Minimum, m_Length - InRate);
		else if(Reel > 0)
			m_Length = minimum(Maximum, m_Length + OutRate);
	}

	// Resolve the routed path in short sweeps, including fast external
	// impulses. Only the last section rotates. Keep the original hook fixed.
	void Solve(CCharacterCore &Player, CCollision &Map, vec2 Previous)
	{
		if(!m_Length) return;
		const CPath Old = *this;
		const vec2 End = Player.m_Pos;
		const int Steps = 1 + int(distance(Previous,End)/6);
		vec2 Last = Previous;
		for(int I=1; I<=Steps; ++I)
		{
			const vec2 To = mix(Previous,End,float(I)/Steps);
			if(!Route(Map,Last,To) || Fixed() >= m_Length)
			{
				// Keep the last valid configuration if the path budget is
				// exhausted. Never release, jump to another side or cut a wall.
				static_cast<CPath &>(*this) = Old;
				Player.m_Pos = Previous;
				m_Length = maximum(m_Length,m_BeforeReel);
				return;
			}
			Last = To;
		}
		const vec2 Anchor = Center(Player);
		const vec2 Delta = End - Anchor;
		const float Dist = length(Delta);
		const float Free = m_Length - Fixed();
		if(Dist <= Free) return;
		const vec2 Normal = Delta / Dist;
		const vec2 Size(Player.PHYS_SIZE, Player.PHYS_SIZE);
		vec2 Correction = -Normal * minimum(CorrectionLimit,Dist-Free);
		bool Death = false;
		vec2 Constrained = End;
		Map.MoveBox(&Constrained, &Correction, Size, 0, &Death);
		// A wall can stop the winch before the commanded radius is reached.
		// Remove outward travel along the collision-resolved step instead.
		const vec2 Rounded(round_to_int(Constrained.x),round_to_int(Constrained.y));
		if(distance(Rounded,Anchor) > Free + GridTolerance || !ClearRay(Map,Pivot(),Constrained))
		{
			static_cast<CPath &>(*this) = Old;
			if(m_Length < m_BeforeReel)
			{
				// One retry without winding. A blocked winch must still allow
				// the body to slide along the wall under its own momentum.
				m_Length = m_BeforeReel;
				Solve(Player,Map,Previous);
				return;
			}
			Player.m_Pos = Previous;
			const vec2 Axis = normalize(Previous-Center(Player));
			Player.m_Vel -= Axis * maximum(0.f,dot(Player.m_Vel,Axis));
			return;
		}
		Player.m_Pos = Constrained;
		Player.m_Death |= Death;

		const vec2 Start = Previous - Anchor;
		const float R = length(Start);
		if(R < .001f) return;
		const vec2 V = Player.m_Vel;
		const bool Changed = Old.m_Count != m_Count || Old.Pivot() != Pivot();
		// Changing pivots does no work. Only reel input can add tangent speed.
		const float Tangent = dot(V, vec2(-Start.y, Start.x) / R);
		const float Change = R - Free;
		const float Gain = Changed || m_Length >= m_BeforeReel || fabsf(Change) <= GridTolerance ? 0 : Change / Free;
		const float Spin = Tangent + sign(Tangent) * minimum(TangentGainLimit, fabsf(Tangent) * Gain);
		const float Radial = Changed ? 0 : clamp(Free - R, -InRate, OutRate);
		const float Allowed = fabsf(Radial) <= GridTolerance ? 0 : Radial;
		const float Along = minimum(dot(V, Normal), Allowed);
		vec2 Next = vec2(-Normal.y, Normal.x) * (Spin * (1 - Damping)) + Normal * Along;
		const float Speed = length(Next);
		const float Limit = Changed || m_Length >= m_BeforeReel ? minimum(SpeedLimit,length(V)) : SpeedLimit;
		if(Speed > Limit) Next *= Limit / Speed;
		m_Tension = length(Next - V);
		if(m_Tension > TensionLimit)
		{
			Next = V + (Next-V)*(TensionLimit/m_Tension);
			m_Tension = TensionLimit;
		}
		Player.m_Vel = Next;
	}
};
}
#endif
