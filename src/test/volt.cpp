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
