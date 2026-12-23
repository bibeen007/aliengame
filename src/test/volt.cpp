#include <gtest/gtest.h>
#include <game/client/volt.h>

TEST(Volt, IdleSequence)
{
	EXPECT_EQ(CVoltPose::SMIRK, CVoltPose::Idle(0).m_Face);
	EXPECT_EQ(CVoltPose::CHEW, CVoltPose::Idle(1.3f).m_Face);
	EXPECT_EQ(CVoltPose::SMALL, CVoltPose::Idle(2.6f).m_Face);
	EXPECT_EQ(CVoltPose::MEDIUM, CVoltPose::Idle(2.9f).m_Face);
	EXPECT_EQ(CVoltPose::BUBBLE, CVoltPose::Idle(3.9f).m_Face);
	EXPECT_EQ(CVoltPose::POP, CVoltPose::Idle(4.20f).m_Face);
	EXPECT_EQ(CVoltPose::SPLAT, CVoltPose::Idle(4.50f).m_Face);
	EXPECT_EQ(CVoltPose::IMPACT, CVoltPose::Idle(4.80f).m_Face);
	EXPECT_EQ(CVoltPose::SMIRK, CVoltPose::Idle(6.05f).m_Face);
}

TEST(Volt, EventPriority)
{
	CVoltMotion Motion;
	CVoltInput In;
	In.m_X = 16;
	In.m_Critical = true;
	EXPECT_EQ(CVoltPose::WORRY, Motion.Update(In, 0, false).m_Face);
	In.m_SinceAttack = 0;
	EXPECT_EQ(CVoltPose::ATTACK, Motion.Update(In, 0.01f, false).m_Face);
	In.m_Hurt = true;
	EXPECT_EQ(CVoltPose::IMPACT, Motion.Update(In, 0.02f, false).m_Face);
	In.m_Hurt = false;
	EXPECT_EQ(CVoltPose::PANIC, Motion.Update(In, 0.22f, false).m_Face);
	In.m_Result = -1;
	EXPECT_EQ(CVoltPose::LOSS, Motion.Update(In, 0.23f, true).m_Face);
	In.m_Result = 1;
	EXPECT_EQ(CVoltPose::WIN, CVoltMotion().Update(In, 1, true).m_Face);
}

TEST(Volt, ReadingAndRecovery)
{
	CVoltMotion Motion;
	CVoltInput In;
	In.m_X = 10;
	EXPECT_EQ(CVoltPose::SPEED, Motion.Update(In, 0, false).m_Face);
	In.m_X = 8;
	EXPECT_EQ(CVoltPose::SPEED, Motion.Update(In, 0.20f, false).m_Face);
	In.m_InAir = true;
	In.m_Y = 12;
	EXPECT_EQ(CVoltPose::FALL, Motion.Update(In, 0.22f, false).m_Face);
	In.m_InAir = false;
	In.m_Y = 0;
	In.m_X = 0;
	EXPECT_LT(Motion.Update(In, 0.25f, false).m_Stretch, 0);
	In.m_Hooked = true;
	In.m_PullX = -1;
	EXPECT_EQ(CVoltPose::FOCUS, Motion.Update(In, 0.5f, false).m_Face);
	EXPECT_LT(Motion.Update(In, 0.55f, false).m_Tilt, 0);
	In = CVoltInput();
	EXPECT_EQ(CVoltPose::SMIRK, Motion.Update(In, 0, false).m_Face);
}

TEST(Volt, ReducedMotionAndPause)
{
	CVoltMotion Motion;
	CVoltInput In;
	for(int i = 0; i <= 35; ++i)
		Motion.Update(In, i*0.1f, false);
	EXPECT_EQ(CVoltPose::BUBBLE, Motion.Update(In, 3.6f, true).m_Face);
	for(int i = 37; i < 48; ++i)
		EXPECT_EQ(CVoltPose::BUBBLE, Motion.Update(In, i*0.1f, true).m_Face);
	In.m_Reduced = true;
	EXPECT_EQ(CVoltPose::SMIRK, Motion.Update(In, 4.8f, false).m_Face);
	In.m_SinceAttack = 0;
	In.m_InAir = In.m_Jump = true;
	CVoltPose Pose = Motion.Update(In, 4.9f, false);
	EXPECT_EQ(CVoltPose::ATTACK, Pose.m_Face);
	EXPECT_FLOAT_EQ(0.0f, Pose.m_Stretch);
	EXPECT_FLOAT_EQ(0.0f, Pose.m_Tilt);
	EXPECT_FLOAT_EQ(0.0f, Pose.m_Kick);
}

TEST(Volt, BoundsAndJump)
{
	CVoltMotion Motion;
	CVoltInput In;
	Motion.Update(In, 0, false);
	In.m_InAir = In.m_Jump = true;
	In.m_Y = -12;
	EXPECT_LT(Motion.Update(In, 0.02f, false).m_Stretch, 0);
	EXPECT_GT(Motion.Update(In, 0.12f, false).m_Stretch, 0);
	for(int i = 13; i < 200; ++i)
	{
		In.m_X = i%2 ? 70 : -70;
		In.m_Y = i%3 ? 80 : -80;
		In.m_Hurt = i%4 == 0;
		CVoltPose Pose = Motion.Update(In, i*0.01f, false);
		EXPECT_LE(fabsf(Pose.m_Stretch), 0.085f);
		EXPECT_LE(fabsf(Pose.m_Tilt), 0.12f);
	}
}

TEST(Volt, AirJumpAndHardLanding)
{
	CVoltMotion Motion;
	CVoltInput In;
	In.m_InAir = true;
	Motion.Update(In, 0, false);
	In.m_Y = -12;
	// Upward momentum alone is not a jump.
	EXPECT_EQ(0, Motion.Update(In, 0.02f, false).m_Ring);
	In.m_AirJump = true;
	CVoltPose Jump = Motion.Update(In, 0.04f, false);
	EXPECT_EQ(CVoltPose::IMPACT, Jump.m_Face);
	EXPECT_GT(Jump.m_Ring, 0);
	EXPECT_LT(Motion.Update(In, 0.1f, false).m_Ring, Jump.m_Ring);
	In.m_Y = 14;
	In.m_AirJump = false;
	Motion.Update(In, 0.4f, false);
	In.m_InAir = false;
	In.m_Y = 0;
	CVoltPose Landing = Motion.Update(In, 0.42f, false);
	EXPECT_LT(Landing.m_Stretch, 0);
	EXPECT_GT(Landing.m_Dust, 0);
	CVoltPose Spring = Motion.Update(In, 0.52f, false);
	EXPECT_GT(Spring.m_Stretch, 0);
	EXPECT_EQ(0, Spring.m_Dust);
}

TEST(Volt, TensionAndRelease)
{
	CVoltMotion Motion;
	CVoltInput In;
	Motion.Update(In, 0, false);
	In.m_Flying = true;
	EXPECT_EQ(CVoltPose::FOCUS, Motion.Update(In, 0.05f, false).m_Face);
	In.m_Flying = false;
	In.m_Hooked = true;
	In.m_PullX = In.m_PullY = 0.7071f;
	CVoltPose Grab = Motion.Update(In, 0.1f, false);
	EXPECT_TRUE(Grab.m_Attach);
	EXPECT_GT(Grab.m_Shear, 0.01f);
	EXPECT_NEAR(Grab.Width()*Grab.Height()-Grab.m_Shear*Grab.m_Shear, 1, 0.00001f);
	EXPECT_FALSE(Motion.Update(In, 0.14f, true).m_Attach);
	EXPECT_FALSE(Motion.Update(In, 0.2f, false).m_Attach);
	In = CVoltInput();
	EXPECT_GT(Motion.Update(In, 0.22f, false).m_Shear, 0);
	EXPECT_NEAR(Motion.Update(In, 0.6f, false).m_Shear, 0, 0.001f);
}

TEST(Volt, BubbleBreaksOnlyWhenPresent)
{
	CVoltMotion Motion;
	CVoltInput In;
	for(int i = 0; i <= 35; i++)
		Motion.Update(In, i*0.1f, false);
	In.m_X = 3;
	EXPECT_EQ(CVoltPose::BUBBLE, Motion.Update(In, 3.55f, false).m_Face);
	In.m_Hurt = In.m_Blast = true;
	In.m_Damage = 4;
	In.m_PushX = -1;
	EXPECT_EQ(CVoltPose::POP, Motion.Update(In, 3.6f, false).m_Face);
	EXPECT_EQ(CVoltPose::IMPACT, CVoltMotion().Update(In, 3.6f, false).m_Face);
	In = CVoltInput();
	EXPECT_EQ(CVoltPose::SPLAT, Motion.Update(In, 3.72f, false).m_Face);
	EXPECT_EQ(CVoltPose::PANIC, Motion.Update(In, 3.91f, false).m_Face);
	EXPECT_EQ(CVoltPose::SMIRK, Motion.Update(In, 4.1f, false).m_Face);
}

TEST(Volt, DifferentWeaponRecovery)
{
	CVoltInput In;
	In.m_SinceAttack = 0.04f;
	In.m_Weapon = CVoltInput::RIFLE;
	const CVoltPose Shot = CVoltMotion().Update(In, 0, false);
	EXPECT_EQ(CVoltPose::FOCUS, Shot.m_Face);
	In.m_Weapon = CVoltInput::GRENADE;
	const CVoltPose Heavy = CVoltMotion().Update(In, 0, false);
	EXPECT_GT(Heavy.m_Recoil, Shot.m_Recoil);
	In.m_Weapon = CVoltInput::HAMMER;
	const CVoltPose Swing = CVoltMotion().Update(In, 0, false);
	EXPECT_GT(Swing.m_Swing, 0);
	EXPECT_EQ(0, Swing.m_Recoil);
	In.m_Reduced = true;
	In.m_Wall = 15;
	In.m_X = -22;
	CVoltPose Quiet = CVoltMotion().Update(In, 0, false);
	EXPECT_EQ(0, Quiet.m_Swing+Quiet.m_Trail+Quiet.m_Stars+Quiet.m_Follow);
}

TEST(Volt, BrakeAndWallAreDistinct)
{
	CVoltMotion Motion;
	CVoltInput In;
	In.m_X = 10;
	Motion.Update(In, 0, false);
	In.m_X = 0;
	CVoltPose Stop = Motion.Update(In, 0.04f, false);
	EXPECT_GT(Stop.m_Dust, 0);
	EXPECT_GT(Stop.m_Slide, 0);
	EXPECT_EQ(0, Stop.m_Stars);
	In.m_X = -5;
	EXPECT_LT(Motion.Update(In, 0.1f, false).m_Slide, 0.0f);
	In.m_Wall = -14;
	CVoltPose Wall = Motion.Update(In, 0.25f, false);
	EXPECT_GT(Wall.m_Stars, 0);
	EXPECT_EQ(CVoltPose::IMPACT, Wall.m_Face);
	EXPECT_EQ(0, Motion.Update(In, 0.5f, false).m_Stars);
}

TEST(Volt, SameMotionAtDifferentRefreshRates)
{
	for(int Rate : {30, 60, 75, 90, 120, 144, 165, 240})
	{
		CVoltMotion Motion;
		CVoltInput In;
		In.m_X = 12;
		In.m_Y = 16;
		In.m_InAir = true;
		int Trails = 0;
		CVoltPose Pose;
		for(int i = 0; i <= Rate; ++i)
		{
			Pose = Motion.Update(In, i/(float)Rate, false);
			Trails += Pose.m_Trail > 0;
		}
		EXPECT_NEAR(0.046f*0.28f, Pose.m_Stretch, 0.0001f);
		EXPECT_NEAR(0.046f*0.96f, Pose.m_Shear, 0.0001f);
		EXPECT_NEAR(0.048f, Pose.m_Tilt, 0.0001f);
		EXPECT_GE(Trails, 14);
		EXPECT_LE(Trails, 16);
		In.m_Hurt = true;
		In.m_Damage = 5;
		Motion.Update(In, 1, false);
		In.m_Hurt = false;
		for(int i = 1; 6*i < Rate; ++i)
			Motion.Update(In, 1+i/(float)Rate, false);
		// Sample exactly 1/6 s after impact, even when it falls between frames.
		Pose = Motion.Update(In, 1+1.0f/6, false);
		EXPECT_EQ(CVoltPose::PANIC, Pose.m_Face);
		EXPECT_NEAR(0.046f*0.28f-0.065f*cosf(5)*expf(-2), Pose.m_Stretch, 0.0001f);
	}
}

TEST(Volt, PredictedJumpSurvivesSkippedFrame)
{
	CVoltMotion Motion;
	CVoltInput In;
	Motion.Update(In, 0, false);
	In.m_Y = -10;
	In.m_InAir = true;
	In.m_JumpBits = 1;
	EXPECT_LT(Motion.Update(In, 0.04f, false).m_Stretch, 0);
	In.m_JumpBits = 3;
	EXPECT_GT(Motion.Update(In, 0.2f, false).m_Ring, 0);
	In.m_AirJump = true;
	EXPECT_LT(Motion.Update(In, 0.24f, false).m_Ring, 0.9f);
	EXPECT_EQ(0, Motion.Update(In, 0.4f, false).m_Ring);
}
