#ifndef GAME_CLIENT_VOLT_H
#define GAME_CLIENT_VOLT_H

#include <base/math.h>
#include <math.h>

// Client-only pose in body-local space. No simulation or network state.
struct CVoltPose
{
	enum EFace
	{
		SMIRK, SPEED, FOCUS, ATTACK,
		IMPACT, PANIC, WORRY, FALL,
		WIN, LOSS, CHEW, SMALL,
		MEDIUM, BUBBLE, POP, SPLAT
	};

	EFace m_Face = SMIRK;
	float m_Stretch = 0.0f; // positive = taller, negative = wider
	float m_Tilt = 0.0f;
	float m_Kick = 0.0f;

	static CVoltPose Idle(float Seconds)
	{
		CVoltPose Pose;
		const float t = fmodf(Seconds, 6.0f);
		if(t < 1.2f)
			return Pose;
		if(t < 2.4f)
		{
			float Phase = fmodf(t-1.2f, 0.4f);
			Pose.m_Face = Phase < 0.24f ? CHEW : SMIRK;
			Pose.m_Stretch = -0.023f*sinf(Phase*5.0f*pi);
		}
		else if(t < 2.75f)
			Pose.m_Face = SMALL;
		else if(t < 3.10f)
			Pose.m_Face = MEDIUM;
		else if(t < 4.14f)
		{
			Pose.m_Face = BUBBLE;
			Pose.m_Stretch = 0.016f*sinf((t-3.10f)*9.0f);
		}
		else if(t < 4.26f)
		{
			Pose.m_Face = POP;
			Pose.m_Stretch = -0.055f;
		}
		else if(t < 4.72f)
		{
			Pose.m_Face = SPLAT;
			Pose.m_Stretch = 0.052f*expf(-9.0f*(t-4.26f));
		}
		else if(t < 5.10f)
			Pose.m_Face = IMPACT;
		return Pose;
	}
};

struct CVoltInput
{
	float m_X = 0.0f, m_Y = 0.0f; // velocity in game units per tick
	float m_AimX = 1.0f, m_AimY = 0.0f;
	float m_PullX = 0.0f, m_PullY = 0.0f;
	float m_SinceAttack = 10.0f;
	bool m_InAir = false, m_Hooked = false, m_Jump = false;
	bool m_Critical = false, m_Hurt = false, m_Reduced = false;
	int m_Result = 0;
};

// Each player has a separate clock. One-shot cues decay in game time.
class CVoltMotion
{
	float m_Last = -1.0f, m_Clock = 0.0f, m_Quiet = 0.0f;
	float m_Land = -1.0f, m_Jump = -1.0f, m_Hit = -1.0f, m_Turn = -1.0f;
	float m_Aim = -1.0f, m_Launch = -1.0f, m_Until = -1.0f;
	float m_Lean = 0.0f, m_Rise = 0.0f;
	CVoltPose::EFace m_Face = CVoltPose::SMIRK;
	CVoltInput m_Prev;

	static int Priority(CVoltPose::EFace Face)
	{
		switch(Face)
		{
		case CVoltPose::WIN:
		case CVoltPose::LOSS: return 8;
		case CVoltPose::IMPACT: return 7;
		case CVoltPose::PANIC: return 6;
		case CVoltPose::ATTACK: return 5;
		case CVoltPose::WORRY: return 4;
		case CVoltPose::FALL: return 3;
		case CVoltPose::FOCUS: return 2;
		case CVoltPose::SPEED: return 1;
		default: return 0;
		}
	}

public:
	CVoltPose Update(const CVoltInput &In, float Time, bool Paused)
	{
		if(Time < m_Last || Time-m_Last > 0.5f)
			*this = CVoltMotion();
		const bool First = m_Last < 0.0f;
		const float Delta = First || Paused ? 0.0f : Time-m_Last;
		m_Last = Time;
		m_Clock += Delta;
		const float t = m_Clock;
		if(First)
			m_Prev = In;
		const float Speed = fabsf(In.m_X);
		const float Change = In.m_X-m_Prev.m_X;
		if(In.m_Hurt)
			m_Hit = t;
		if(t-m_Hit < 0.20f && (Speed > 14.0f || In.m_Y < -15.0f))
			m_Launch = t;
		if(!In.m_InAir && m_Prev.m_InAir && m_Prev.m_Y > 1.0f)
			m_Land = t;
		if((In.m_Jump && !m_Prev.m_Jump) || (In.m_Y < -5.0f && In.m_Y-m_Prev.m_Y < -5.0f))
			m_Jump = t;
		if(In.m_AimX*m_Prev.m_AimX + In.m_AimY*m_Prev.m_AimY < 0.988f)
			m_Aim = t;
		if(In.m_X*m_Prev.m_X <= 0.0f && fabsf(Change) > 0.5f)
			m_Turn = t;
		m_Prev = In;

		CVoltPose::EFace Next = CVoltPose::SMIRK;
		if(In.m_Result)
			Next = In.m_Result > 0 ? CVoltPose::WIN : CVoltPose::LOSS;
		else if(t-m_Hit < 0.16f)
			Next = CVoltPose::IMPACT;
		else if(t-m_Launch < 0.34f)
			Next = CVoltPose::PANIC;
		else if(In.m_SinceAttack < 0.19f)
			Next = CVoltPose::ATTACK;
		else if(In.m_Critical)
			Next = CVoltPose::WORRY;
		else if(In.m_InAir && In.m_Y > 11.0f)
			Next = CVoltPose::FALL;
		else if(In.m_Hooked || t-m_Aim < 0.30f || In.m_SinceAttack < 0.48f)
			Next = CVoltPose::FOCUS;
		else if(Speed > (m_Face == CVoltPose::SPEED ? 7.0f : 9.0f))
			Next = CVoltPose::SPEED;

		if(Next != m_Face && (t >= m_Until || Priority(Next) > Priority(m_Face)))
		{
			m_Face = Next;
			m_Until = t + 0.12f;
		}
		CVoltPose Pose;
		Pose.m_Face = m_Face;
		if(In.m_Reduced)
			return Pose;

		if(m_Face != CVoltPose::SMIRK || In.m_InAir || Speed > 0.3f || In.m_Hooked)
			m_Quiet = t;
		else
			Pose = CVoltPose::Idle(t-m_Quiet);

		// Smooth sustained loads separately from short contact and recoil impulses.
		const float Follow = 1.0f-expf(-16.0f*Delta);
		const float Turn = maximum(0.0f, 1.0f-6.0f*(t-m_Turn));
		const float Lean = In.m_X*0.004f + In.m_PullX*0.085f + Turn*sign(In.m_X)*0.07f;
		const float Rise = fabsf(In.m_Y)*0.0025f-Speed*0.003f + (fabsf(In.m_PullY)-fabsf(In.m_PullX))*0.032f;
		m_Lean = mix(m_Lean, clamp(Lean,-0.12f,0.12f), Follow);
		m_Rise = mix(m_Rise, clamp(Rise,-0.055f,0.055f), Follow);
		float Jump = t-m_Jump;
		float Land = t-m_Land;
		float Hit = t-m_Hit;
		if(Jump < 0.19f)
			Pose.m_Stretch += Jump < 0.04f ? -0.052f : 0.075f*sinf((Jump-0.04f)*pi/0.15f);
		if(Land < 0.22f)
			Pose.m_Stretch -= 0.085f*cosf(Land*30.0f)*expf(-10.0f*Land);
		if(Hit < 0.18f)
			Pose.m_Stretch -= 0.08f*cosf(Hit*32.0f)*expf(-12.0f*Hit);
		Pose.m_Stretch = clamp(Pose.m_Stretch+m_Rise, -0.085f, 0.085f);
		Pose.m_Tilt = m_Lean;
		Pose.m_Kick = maximum(0.0f, 1.0f-In.m_SinceAttack*8.0f);
		return Pose;
	}
};

#endif
