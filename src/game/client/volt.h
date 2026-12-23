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

	// Symmetric stretch in screen space. det = 1 even for diagonal pulls.
	float m_Shear = 0.0f;
	float Width() const { return 1.0f-m_Stretch; }
	float Height() const { return (1.0f+m_Shear*m_Shear)/Width(); }
	float m_Follow = 0.0f, m_Boot = 0.0f, m_Slide = 0.0f;
	float m_Blink = 0.0f, m_Brow = 0.0f, m_Jaw = 0.0f, m_Gum = 0.0f;
	float m_Recoil = 0.0f, m_Swing = 0.0f;
	float m_Dust = 0.0f, m_Trail = 0.0f, m_Stars = 0.0f, m_Ring = 0.0f;
	bool m_Attach = false;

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
		{
			Pose.m_Face = SMALL;
			Pose.m_Gum = (t-2.4f)/0.35f-0.5f;
		}
		else if(t < 3.10f)
		{
			Pose.m_Face = MEDIUM;
			Pose.m_Gum = (t-2.75f)/0.35f-0.5f;
		}
		else if(t < 4.14f)
		{
			Pose.m_Face = BUBBLE;
			Pose.m_Gum = 0.14f*sinf((t-3.1f)*10.0f)-0.4f*expf(-12*(t-3.1f));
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
	enum EWeapon { OTHER, RIFLE, GRENADE, HAMMER };
	EWeapon m_Weapon = OTHER;
	bool m_AirJump = false, m_Flying = false, m_Blast = false;
	float m_Damage = 0.0f, m_PushX = 0.0f;
	float m_Wall = 0.0f, m_Ceiling = 0.0f, m_Landing = 0.0f;
	int m_JumpBits = 0;
	int m_Result = 0;
};

// Per-client history. Times are seconds on the unpaused game clock.
class CVoltMotion
{
	float m_Last = -1.0f, m_Clock = 0.0f, m_Quiet = 0.0f;
	float m_Land = -1.0f, m_Jump = -1.0f, m_Hit = -1.0f, m_Turn = -1.0f;
	float m_Aim = -1.0f, m_Launch = -1.0f, m_Until = -1.0f;
	float m_Cast = -1.0f, m_Catch = -1.0f, m_Release = -1.0f;
	float m_Brake = -1.0f, m_Contact = -1.0f, m_Pop = -1.0f;
	float m_Dust = -1.0f, m_Trail = -1.0f, m_Fast = -1.0f;
	float m_Lean = 0, m_Rise = 0, m_Shear = 0, m_Follow = 0;
	float m_LagX = 0, m_LastRun = 0, m_Stop = 0, m_Force = 0;
	float m_Normal = 0, m_Floor = 0, m_Push = 0, m_Tension = 0;
	float m_LookX = 1, m_LookY = 0;
	bool m_Double = false, m_Blast = false, m_Bubble = false;
	CVoltPose::EFace m_Face = CVoltPose::SMIRK;
	CVoltInput m_Prev;
	CVoltPose m_Pose;

	void Observe(const CVoltInput &In, CVoltPose &Pose);
	void Expression(const CVoltInput &In, CVoltPose &Pose);
	void Deform(const CVoltInput &In, CVoltPose &Pose, float Delta);

public:
	CVoltPose Update(const CVoltInput &In, float Time, bool Paused);
};

#endif
