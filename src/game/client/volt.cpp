#include "volt.h"

namespace
{
float Unit(float x)
{
	return clamp(x, 0.0f, 1.0f);
}

// Damped overshoot with a finite tail. No integration step tied to refresh rate.
float Bounce(float Age)
{
	return Age < 0.32f ? cosf(Age*30.0f)*expf(-12.0f*Age)*(1.0f-Unit((Age-0.22f)*10)) : 0.0f;
}

int Priority(CVoltPose::EFace Face)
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
}

void CVoltMotion::Observe(const CVoltInput &In, CVoltPose &Pose)
{
	const float t = m_Clock;
	const float Speed = hypotf(In.m_X, In.m_Y);
	const float Run = fabsf(In.m_X);
	const float Accel = fabsf(In.m_X-m_LagX);
	const bool Attach = In.m_Hooked && !m_Prev.m_Hooked;
	if(In.m_Flying && !m_Prev.m_Flying)
		m_Cast = t;
	if(Attach)
		m_Catch = t;
	if(!In.m_Hooked && m_Prev.m_Hooked)
		m_Release = t;
	if(In.m_Hooked)
		m_Tension = In.m_PullX;

	if(In.m_Hurt)
	{
		m_Hit = t;
		m_Force = Unit(0.22f+0.18f*In.m_Damage+0.02f*Speed);
		m_Push = In.m_PushX;
		m_Blast = In.m_Blast;
		if(In.m_Blast || In.m_Damage >= 3 || Speed > 14)
		{
			m_Launch = t;
			Pose.m_Stars = m_Force;
			if(m_Bubble)
				m_Pop = t;
		}
	}
	if(t-m_Hit < 0.20f && Speed > 14)
		m_Launch = t;

	// At low frame rates the renderer may skip the tick of a predicted jump.
	// The held bits survive that tick. Merge with snapshot events without replaying them.
	const int Rising = In.m_JumpBits & ~m_Prev.m_JumpBits;
	const bool Double = (In.m_AirJump && !m_Prev.m_AirJump) || (Rising & 2);
	const bool Ground = (In.m_Jump && !m_Prev.m_Jump) || ((Rising & 1) && !(In.m_JumpBits & 2) && In.m_Y < 0);
	if((Double || Ground) && (Double != m_Double || t-m_Jump > 0.08f))
	{
		m_Jump = t;
		m_Double = Double;
	}
	const float Down = maximum(In.m_Landing, m_Prev.m_Y);
	if(!In.m_InAir && m_Prev.m_InAir && Down > 1)
	{
		m_Land = t;
		m_Floor = Unit(Down/14);
		Pose.m_Dust = m_Floor;
	}
	if((In.m_Wall != 0 && !m_Prev.m_Wall) || (In.m_Ceiling > 0 && !m_Prev.m_Ceiling))
	{
		m_Contact = t;
		m_Normal = In.m_Wall != 0 ? Unit(fabsf(In.m_Wall)/16) : -Unit(In.m_Ceiling/16);
		Pose.m_Stars = maximum(Pose.m_Stars, fabsf(m_Normal));
	}
	if(t-m_Land < 0.14f && m_Floor >= 0.85f)
		Pose.m_Stars = maximum(Pose.m_Stars, m_Floor);
	if(m_Bubble && Pose.m_Stars >= 0.7f)
		m_Pop = t;

	Pose.m_Stars = maximum(m_Force*Unit(1-(t-m_Hit)/0.18f), fabsf(m_Normal)*Unit(1-(t-m_Contact)/0.16f));
	Pose.m_Stars = maximum(Pose.m_Stars, m_Floor*Unit((m_Floor-0.80f)*10)*Unit(1-(t-m_Land)/0.15f));

	// Keep the last significant run through the zero crossing.
	if(Run > 2.0f)
	{
		if(t-m_Fast < 0.18f && In.m_X*m_LastRun < 0)
			m_Turn = t;
		m_LastRun = In.m_X;
		m_Fast = t;
	}
	if(!In.m_InAir && fabsf(m_LagX)-Run > 2.2f && t-m_Brake > 0.2f)
	{
		m_Brake = t;
		m_Stop = clamp(m_LagX/9, -1.0f, 1.0f);
		Pose.m_Dust = maximum(Pose.m_Dust, fabsf(m_Stop));
	}
	if(!In.m_InAir && Accel > 4 && Run > 5 && t-m_Dust > 0.22f)
		Pose.m_Dust = maximum(Pose.m_Dust, Unit(Accel/10));
	if(Pose.m_Dust > 0)
		m_Dust = t;
	if(Speed > 12 && t >= m_Trail)
	{
		Pose.m_Trail = Unit((Speed-12)/12);
		const float Interval = 1.0f/15;
		m_Trail = (t-m_Trail >= Interval ? t : m_Trail)+Interval;
	}
	Pose.m_Attach = Attach;
	if(In.m_AimX*m_LookX+In.m_AimY*m_LookY < 0.988f)
	{
		m_Aim = t;
		m_LookX = In.m_AimX;
		m_LookY = In.m_AimY;
	}
}

void CVoltMotion::Expression(const CVoltInput &In, CVoltPose &Pose)
{
	const float t = m_Clock;
	const float Speed = hypotf(In.m_X, In.m_Y);
	CVoltPose::EFace Next = CVoltPose::SMIRK;
	if(In.m_Result)
		Next = In.m_Result > 0 ? CVoltPose::WIN : CVoltPose::LOSS;
	else if(t-m_Hit < 0.16f || t-m_Contact < 0.16f || (t-m_Land < 0.14f && m_Floor >= 0.85f) || (m_Double && t-m_Jump < 0.12f))
		Next = CVoltPose::IMPACT;
	else if(t-m_Launch < 0.34f || (In.m_Hooked && Speed > 21))
		Next = CVoltPose::PANIC;
	else if(In.m_SinceAttack < 0.19f && In.m_Weapon != CVoltInput::RIFLE)
		Next = CVoltPose::ATTACK;
	else if(In.m_Critical)
		Next = CVoltPose::WORRY;
	else if(In.m_InAir && In.m_Y > 11)
		Next = CVoltPose::FALL;
	else if(In.m_Flying || t-m_Catch < 0.15f || t-m_Aim < 0.30f || In.m_SinceAttack < 0.48f)
		Next = CVoltPose::FOCUS;
	else if(Speed > (m_Face == CVoltPose::SPEED ? 7.0f : 9.0f))
		Next = CVoltPose::SPEED;
	else if(In.m_Hooked)
		Next = CVoltPose::FOCUS;
	else if(t-m_Brake < 0.3f && fabsf(m_Stop) > 0.8f && Speed < 2)
		Next = CVoltPose::WORRY; // Winded after a hard stop.

	if(Next != m_Face && (t >= m_Until || Priority(Next) > Priority(m_Face)))
	{
		m_Face = Next;
		m_Until = t+0.12f;
	}
	Pose.m_Face = m_Face;
	if(m_Face != CVoltPose::SMIRK || In.m_InAir || Speed > 6 || In.m_Reduced)
		m_Quiet = t;
	else
	{
		const CVoltPose Idle = CVoltPose::Idle(t-m_Quiet);
		Pose.m_Face = Idle.m_Face;
		Pose.m_Gum = Idle.m_Gum;
		Pose.m_Stretch = Idle.m_Stretch;
	}
	if(!In.m_Result && !In.m_Reduced && t-m_Pop < 0.28f)
		Pose.m_Face = t-m_Pop < 0.09f ? CVoltPose::POP : CVoltPose::SPLAT;
	m_Bubble = Pose.m_Face >= CVoltPose::SMALL && Pose.m_Face <= CVoltPose::BUBBLE;
}

void CVoltMotion::Deform(const CVoltInput &In, CVoltPose &Pose, float Delta)
{
	const float t = m_Clock;
	const float X = In.m_X, Y = In.m_Y;
	const float Speed = hypotf(X, Y);
	const float V = (0.046f*Unit(Speed/18)+0.024f*Unit(fabsf(X-m_LagX)/7))/maximum(1.0f, Speed*Speed);
	const float Pull = In.m_Hooked ? 0.037f+0.041f*Bounce(t-m_Catch) : 0.0f;
	const float P = In.m_PullX, Q = In.m_PullY;
	const float Follow = 1-expf(-20*Delta);
	// Project velocity and traction onto two independent stretch axes.
	m_Rise = mix(m_Rise, V*(Y*Y-X*X)+Pull*(Q*Q-P*P), Follow);
	m_Shear = mix(m_Shear, 2*(V*X*Y+Pull*P*Q), Follow);
	m_Lean = mix(m_Lean, clamp(X*0.004f+P*0.08f,-0.1f,0.1f), Follow);
	m_LagX = mix(m_LagX, X, 1-expf(-12*Delta));

	const float Jump = t-m_Jump;
	const float TakeOff = Jump < 0.2f ? -cosf(Jump*31.416f)*Unit(2-Jump*10) : 0;
	const float Land = m_Floor*Bounce(t-m_Land);
	const float Hit = m_Force*Bounce(t-m_Hit);
	const float Brake = m_Stop*Bounce(t-m_Brake);
	const float Cast = Bounce(t-m_Cast);
	const float Turn = sign(m_LastRun)*Bounce(t-m_Turn);
	const float Fire = Unit(In.m_SinceAttack/(In.m_Weapon == CVoltInput::GRENADE ? 0.19f : 0.12f));
	const float Kick = Fire < 1 ? sinf(pi*sqrtf(Fire))*(1-Fire) : 0;
	Pose.m_Kick = Kick*(In.m_Weapon == CVoltInput::GRENADE ? 1.6f : 1);
	if(In.m_Weapon == CVoltInput::HAMMER)
		Pose.m_Swing = Kick*0.27f;
	else if(In.m_Weapon == CVoltInput::GRENADE || In.m_Weapon == CVoltInput::RIFLE)
		Pose.m_Recoil = Kick*(In.m_Weapon == CVoltInput::GRENADE ? 4.5f : 1.8f);

	float Stretch = Pose.m_Stretch+m_Rise + (m_Double ? 0.066f : 0.055f)*TakeOff - 0.10f*Land;
	Stretch += 0.085f*m_Normal*Bounce(t-m_Contact)-0.065f*Hit+0.063f*fabsf(Brake);
	Stretch += 0.038f*(Pose.m_Kick+Cast)*(In.m_AimX*In.m_AimX-In.m_AimY*In.m_AimY);
	const float Limit = maximum(1.0f, hypotf(Stretch, m_Shear)/0.0849f);
	Pose.m_Stretch = Stretch/Limit;
	Pose.m_Shear = m_Shear/Limit;
	float Tilt = m_Lean-0.085f*Turn+0.07f*Brake-m_Tension*0.08f*Bounce(t-m_Release);
	Tilt += m_Push*Hit*(m_Blast ? 0.21f : 0.10f) - In.m_AimX*0.06f*(Cast+Pose.m_Kick);
	Pose.m_Tilt = clamp(Tilt, -0.12f, 0.12f);
	m_Follow = mix(m_Follow, Pose.m_Tilt, 1-expf(-10*Delta));
	Pose.m_Follow = clamp(m_Follow-Pose.m_Tilt+(m_LagX-X)*0.006f, -0.14f, 0.14f);
	Pose.m_Slide = 3*Brake+1.7f*Turn;
	Pose.m_Boot = 0.27f*TakeOff-0.2f*Land+0.12f*Unit(Y/14);
	Pose.m_Ring = maximum(m_Double ? Unit(1-Jump/0.16f) : 0.0f, m_Floor*Unit(1-(t-m_Land)/0.14f));

	const float Blink = fabsf(fmodf(t, 5.7f)-0.86f);
	const float Blink2 = fabsf(fmodf(t, 5.7f)-3.47f);
	if(m_Face == CVoltPose::SMIRK || m_Face == CVoltPose::SPEED)
		Pose.m_Blink = Unit(1-minimum(Blink,Blink2)/0.069f);
	if(m_Force < 0.72f && !m_Blast)
		Pose.m_Blink = maximum(Pose.m_Blink, Unit(1-(t-m_Hit)/0.08f));
	Pose.m_Brow = 0.2f*sinf(4*t)+0.62f*Bounce(t-m_Jump)+0.8f*Hit-0.6f*Kick;
	if(Pose.m_Face == CVoltPose::WORRY && !In.m_Critical)
		Pose.m_Blink = 0.5f*Unit(1-(t-m_Brake)/0.3f);
	if(Pose.m_Face == CVoltPose::FALL)
		Pose.m_Jaw = Unit((Y-11)/10)-0.5f;
	else if(Pose.m_Face == CVoltPose::CHEW)
		Pose.m_Jaw = 0.6f*sinf((t-m_Quiet)*5*pi);
	else if(Pose.m_Face == CVoltPose::SPEED)
	{
		// The tongue belongs to the SPEED drawing. Let it hang on occasional long runs.
		const float Tongue = Unit(3*sinf(3*t)-2);
		Pose.m_Jaw = 0.22f*sinf(t*15)+0.52f*Tongue;
	}
	if(m_Bubble)
		Pose.m_Gum += clamp((m_LagX-X)*0.05f,-0.25f,0.25f);
}

CVoltPose CVoltMotion::Update(const CVoltInput &In, float Time, bool Paused)
{
	if(Time < m_Last || Time-m_Last > 0.5f)
		*this = CVoltMotion();
	const bool First = m_Last < 0;
	const float Delta = First || Paused ? 0.0f : Time-m_Last;
	m_Last = Time;
	m_Clock += Delta;
	if(First)
	{
		m_Prev = In;
		m_LagX = In.m_X;
		m_LookX = In.m_AimX;
		m_LookY = In.m_AimY;
	}
	if(Paused && !First && !In.m_Result && In.m_Reduced == m_Prev.m_Reduced)
	{
		CVoltPose Frozen = m_Pose;
		Frozen.m_Attach = false;
		Frozen.m_Trail = Frozen.m_Dust = 0;
		return Frozen;
	}
	CVoltPose Pose;
	Observe(In, Pose);
	Expression(In, Pose);
	if(!In.m_Reduced)
		Deform(In, Pose, Delta);
	else
	{
		const CVoltPose::EFace Face = Pose.m_Face;
		Pose = CVoltPose();
		Pose.m_Face = Face;
		m_LagX = In.m_X;
	}
	m_Prev = In;
	m_Pose = Pose;
	return Pose;
}
