/* (c) Magnus Auvinen. See licence.txt in the root of the distribution for more information. */
/* If you are missing that file, acquire a complete release at teeworlds.com.                */
#include <engine/demo.h>
#include <engine/engine.h>
#include <engine/graphics.h>
#include <engine/shared/config.h>
#include <generated/protocol.h>
#include <generated/client_data.h>

#include <game/client/animstate.h>
#include <game/client/gameclient.h>
#include <game/client/ui.h>
#include <game/client/render.h>

#include <game/client/components/flow.h>
#include <game/client/components/skins.h>
#include <game/client/components/effects.h>
#include <game/client/components/sounds.h>
#include <game/client/components/controls.h>

#include "players.h"

void CPlayers::RenderHook(
	const CNetObj_Character *pPrevChar,
	const CNetObj_Character *pPlayerChar,
	const CTeeRenderInfo *pRenderInfo,
	int ClientID
	) const
{
	CNetObj_Character Prev = *pPrevChar;
	CNetObj_Character Player = *pPlayerChar;
	CTeeRenderInfo RenderInfo = *pRenderInfo;

	float IntraTick = Client()->IntraGameTick();

	// set size
	RenderInfo.m_Size = 64.0f;

	if(m_pClient->ShouldUsePredicted() && m_pClient->ShouldUsePredictedChar(ClientID))
	{
		m_pClient->UsePredictedChar(&Prev, &Player, &IntraTick, ClientID);
	}

	vec2 Position = mix(vec2(Prev.m_X, Prev.m_Y), vec2(Player.m_X, Player.m_Y), IntraTick);

	// draw hook
	if(Prev.m_HookState>0 && Player.m_HookState>0)
	{
		Graphics()->TextureSet(g_pData->m_aImages[IMAGE_GAME].m_Id);
		Graphics()->QuadsBegin();

		vec2 HookPos;

		if(Player.m_HookedPlayer != -1 && m_pClient->m_Snap.m_aCharacters[Player.m_HookedPlayer].m_Active)
		{
			// `HookedPlayer != -1` means that a player is being hooked
			bool Predicted = m_pClient->ShouldUsePredicted() && m_pClient->ShouldUsePredictedChar(Player.m_HookedPlayer);
			HookPos = m_pClient->GetCharPos(Player.m_HookedPlayer, Predicted);
		}
		else
		{
			// The hook is in the air, on a hookable tile or the hooked player is out of range
			HookPos = mix(vec2(Prev.m_HookX, Prev.m_HookY), vec2(Player.m_HookX, Player.m_HookY), IntraTick);
		}

		const float HookDistance = distance(Position, HookPos);
		vec2 Dir = normalize(Position - HookPos);

		Graphics()->QuadsSetRotation(angle(Dir)+pi);

		// render head
		RenderTools()->SelectSprite(SPRITE_HOOK_HEAD);
		IGraphics::CQuadItem QuadItem(HookPos.x, HookPos.y, 24,16);
		Graphics()->QuadsDraw(&QuadItem, 1);

		// Highlight the actual attachment, including predicted hooks.
		if(Player.m_HookState == HOOK_GRABBED)
		{
			RenderTools()->SelectSprite(SPRITE_STAR1);
			RenderTools()->DrawSprite(HookPos.x, HookPos.y, Prev.m_HookState == HOOK_GRABBED || Config()->m_ClReduceCartoon ? 13.0f : 28.0f);
		}

		RenderTools()->SelectSprite(SPRITE_HOOK_CHAIN);
		IGraphics::CQuadItem aArray[1024];
		int i = 0;
		for(float f = 16; f < HookDistance && i < 1024; f += 16, i++)
		{
			vec2 p = HookPos + Dir*f;
			aArray[i] = IGraphics::CQuadItem(p.x, p.y,16,16);
		}

		Graphics()->QuadsDraw(aArray, i);
		Graphics()->QuadsSetRotation(0);
		Graphics()->QuadsEnd();

		RenderTools()->RenderTeeHand(&RenderInfo, Position, normalize(HookPos - Position), -pi/2, vec2(20, 0));
	}
}

void CPlayers::OnReset()
{
	for(int i = 0; i < MAX_CLIENTS; ++i)
	{
		m_aMotion[i] = CVoltMotion();
		m_aHit[i] = CHit();
	}
}

void CPlayers::OnDamage(int ClientID, int Amount, float SourceAngle, bool Blast)
{
	if(ClientID < 0 || ClientID >= MAX_CLIENTS || Amount <= 0)
		return;
	CHit &Hit = m_aHit[ClientID];
	if(Amount >= Hit.m_Amount)
		Hit.m_PushX = -cosf(SourceAngle);
	Hit.m_Amount += Amount;
	Hit.m_Blast |= Blast;
}

void CPlayers::RenderPlayer(
	const CNetObj_Character *pPrevChar,
	const CNetObj_Character *pPlayerChar,
	const CNetObj_PlayerInfo *pPlayerInfo,
	const CTeeRenderInfo *pRenderInfo,
	int ClientID
	)
{
	CNetObj_Character Prev = *pPrevChar;
	CNetObj_Character Player = *pPlayerChar;
	CTeeRenderInfo RenderInfo = *pRenderInfo;

	// set size
	RenderInfo.m_Size = 64.0f;

	float IntraTick = Client()->IntraGameTick();

	if(Prev.m_Angle < pi*-128 && Player.m_Angle > pi*128)
		Prev.m_Angle += 2*pi*256;
	else if(Prev.m_Angle > pi*128 && Player.m_Angle < pi*-128)
		Player.m_Angle += 2*pi*256;
	float Angle = mix((float)Prev.m_Angle, (float)Player.m_Angle, IntraTick)/256.0f;

	if(m_pClient->m_LocalClientID == ClientID && Client()->State() != IClient::STATE_DEMOPLAYBACK)
	{
		// just use the direct input if it's local player we are rendering
		Angle = angle(m_pClient->m_pControls->m_MousePos);
	}

	if(m_pClient->ShouldUsePredicted() && m_pClient->ShouldUsePredictedChar(ClientID))
	{
		m_pClient->UsePredictedChar(&Prev, &Player, &IntraTick, ClientID);
	}
	const bool Paused = m_pClient->IsWorldPaused() || m_pClient->IsDemoPlaybackPaused();

	vec2 Direction = direction(Angle);
	vec2 Position = mix(vec2(Prev.m_X, Prev.m_Y), vec2(Player.m_X, Player.m_Y), IntraTick);
	vec2 Vel = mix(vec2(Prev.m_VelX/256.0f, Prev.m_VelY/256.0f), vec2(Player.m_VelX/256.0f, Player.m_VelY/256.0f), IntraTick);

	m_pClient->m_pFlow->Add(Position, Vel*100.0f, 10.0f);

	RenderInfo.m_GotAirJump = Player.m_Jumped&2?0:1;

	bool Stationary = Player.m_VelX <= 1 && Player.m_VelX >= -1;
	bool InAir = !Collision()->CheckPoint(Player.m_X, Player.m_Y+16);
	if(RenderInfo.m_Alien)
	{
		// Consume the same interpolated pose as the weapon. Neither snapshot is written.
		CVoltInput Input;
		Input.m_X = Vel.x;
		Input.m_Y = Vel.y;
		Input.m_AimX = Direction.x;
		Input.m_AimY = Direction.y;
		// Match the two support probes of CCharacterCore, including a single boot on a ledge.
		const float Half = CCharacterCore::PHYS_SIZE/2;
		Input.m_InAir = !Collision()->CheckPoint(Player.m_X+Half, Player.m_Y+Half+5) &&
			!Collision()->CheckPoint(Player.m_X-Half, Player.m_Y+Half+5);
		// Predicted cores write jump bits, but the event mask belongs to the snapshot.
		const bool Predicted = m_pClient->ShouldUsePredicted() && m_pClient->ShouldUsePredictedChar(ClientID);
		const int Events = Predicted ? 0 : Player.m_TriggeredEvents;
		Input.m_JumpBits = Player.m_Jumped;
		Input.m_AirJump = (Events & COREEVENTFLAG_AIR_JUMP) || ((Player.m_Jumped & 2) && !(Prev.m_Jumped & 2));
		Input.m_Jump = (Events & COREEVENTFLAG_GROUND_JUMP) ||
			(!Input.m_AirJump && (Player.m_Jumped & 1) && !(Prev.m_Jumped & 1) && Player.m_VelY < 0);
		const CHit &Hit = m_aHit[ClientID];
		Input.m_Hurt = Hit.m_Amount > 0;
		Input.m_Damage = Hit.m_Amount;
		Input.m_PushX = Hit.m_PushX;
		Input.m_Blast = Hit.m_Blast;
		const float Vx = Prev.m_VelX/256.0f;
		const float Vy = Prev.m_VelY/256.0f;
		if(fabsf(Vx) > 8 && fabsf(Player.m_VelX/256.0f) < 1 &&
			Collision()->CheckPoint(Player.m_X+sign(Vx)*16, Player.m_Y))
			Input.m_Wall = Vx;
		if(Vy < -8 && Player.m_VelY >= 0 && Collision()->CheckPoint(Player.m_X, Player.m_Y-16))
			Input.m_Ceiling = -Vy;
		Input.m_Landing = Vy;
		Input.m_Flying = Player.m_HookState == HOOK_FLYING;
		if(Player.m_Weapon == WEAPON_HAMMER)
			Input.m_Weapon = CVoltInput::HAMMER;
		else if(Player.m_Weapon == WEAPON_GRENADE)
			Input.m_Weapon = CVoltInput::GRENADE;
		else if(Player.m_Weapon == WEAPON_GUN || Player.m_Weapon == WEAPON_LASER)
			Input.m_Weapon = CVoltInput::RIFLE;
		Input.m_Critical = Player.m_Health > 0 && Player.m_Health <= 2;
		Input.m_Reduced = Config()->m_ClReduceCartoon != 0;
		Input.m_Hooked = Player.m_HookState == HOOK_GRABBED;
		if(Input.m_Hooked)
		{
			vec2 Pull = vec2(Player.m_HookX, Player.m_HookY)-Position;
			if(length(Pull) > 1.0f)
			{
				Pull = normalize(Pull)*clamp(length(Pull)/80.0f, 0.0f, 1.0f);
				Input.m_PullX = Pull.x;
				Input.m_PullY = Pull.y;
			}
		}
		const float Tick = Client()->PrevGameTick()+Client()->GameTickTime()*Client()->GameTickSpeed();
		if(Player.m_AttackTick > 0)
			Input.m_SinceAttack = maximum(0.0f, (Tick-Player.m_AttackTick)/Client()->GameTickSpeed());
		const CNetObj_GameDataTeam *pScore = m_pClient->m_Snap.m_pGameDataTeam;
		const CNetObj_GameData *pGame = m_pClient->m_Snap.m_pGameData;
		int Team = m_pClient->m_aClients[ClientID].m_Team;
		if(pScore && pGame && (pGame->m_GameStateFlags&GAMESTATEFLAG_GAMEOVER) &&
			(Team == TEAM_RED || Team == TEAM_BLUE) && pScore->m_TeamscoreRed != pScore->m_TeamscoreBlue)
		{
			bool RedWon = pScore->m_TeamscoreRed > pScore->m_TeamscoreBlue;
			Input.m_Result = RedWon == (Team == TEAM_RED) ? 1 : -1;
		}
		RenderInfo.m_VoltPose = m_aMotion[ClientID].Update(Input, Tick/Client()->GameTickSpeed(), Paused);
		if(!Paused && !Input.m_Reduced)
			m_pClient->m_pEffects->Cartoon(Position, Vel, vec2(Player.m_HookX, Player.m_HookY), RenderInfo.m_VoltPose);
	}
	m_aHit[ClientID] = CHit();

	bool WantOtherDir = (Player.m_Direction == -1 && Vel.x > 0) || (Player.m_Direction == 1 && Vel.x < 0);

	// evaluate animation
	const float WalkTimeMagic = 100.0f;
	float WalkTime =
		((Position.x >= 0)
			? fmod(Position.x, WalkTimeMagic)
			: WalkTimeMagic - fmod(-Position.x, WalkTimeMagic))
		/ WalkTimeMagic;
	CAnimState State;
	State.Set(&g_pData->m_aAnimations[ANIM_BASE], 0);

	if(InAir)
		State.Add(&g_pData->m_aAnimations[ANIM_INAIR], 0, 1.0f); // TODO: some sort of time here
	else if(Stationary)
		State.Add(&g_pData->m_aAnimations[ANIM_IDLE], 0, 1.0f); // TODO: some sort of time here
	else if(!WantOtherDir)
		State.Add(&g_pData->m_aAnimations[ANIM_WALK], WalkTime, 1.0f);

	static float s_LastGameTickTime = Client()->GameTickTime();
	static float s_LastIntraTick = IntraTick;
	static float s_TimeUntilAnimationFrame = 1.0f;
	bool UpdateSingleAnimationFrame = false;
	if(!Paused)
	{
		s_LastGameTickTime = Client()->GameTickTime();
		s_LastIntraTick = IntraTick;
		s_TimeUntilAnimationFrame -= m_pClient->GetAnimationPlaybackSpeed();
		if(s_TimeUntilAnimationFrame <= 0.0f)
		{
			s_TimeUntilAnimationFrame += 1.0f;
			UpdateSingleAnimationFrame = true;
		}
	}

	if(Player.m_Weapon == WEAPON_HAMMER)
	{
		float ct = (Client()->PrevGameTick()-Player.m_AttackTick)/(float)SERVER_TICK_SPEED + s_LastGameTickTime;
		State.Add(&g_pData->m_aAnimations[ANIM_HAMMER_SWING], clamp(ct*5.0f,0.0f,1.0f), 1.0f);
	}
	if(Player.m_Weapon == WEAPON_NINJA)
	{
		float ct = (Client()->PrevGameTick()-Player.m_AttackTick)/(float)SERVER_TICK_SPEED + s_LastGameTickTime;
		State.Add(&g_pData->m_aAnimations[ANIM_NINJA_SWING], clamp(ct*2.0f,0.0f,1.0f), 1.0f);
	}

	// do skidding
	if(!InAir && WantOtherDir && length(Vel*50) > 500.0f)
	{
		static int64 s_SkidSoundTime = 0;
		if(time_get() - s_SkidSoundTime > time_freq()/10)
		{
			m_pClient->m_pSounds->PlayAt(CSounds::CHN_WORLD, SOUND_PLAYER_SKID, 0.25f, Position);
			s_SkidSoundTime = time_get();
		}

		m_pClient->m_pEffects->SkidTrail(
			Position+vec2(-Player.m_Direction*6,12),
			vec2(-Player.m_Direction*100*length(Vel),-50)
		);
	}

	// draw gun
	if(Player.m_Weapon >= 0)
	{
		Graphics()->TextureSet(g_pData->m_aImages[IMAGE_GAME].m_Id);
		Graphics()->QuadsBegin();
		const float Stars = RenderInfo.m_VoltPose.m_Stars;
		if(Stars > 0)
		{
			RenderTools()->SelectSprite(SPRITE_STAR1);
			Graphics()->SetColor(1, 0.9f, 0.48f, Stars);
			RenderTools()->DrawSprite(Position.x-15, Position.y-33+Stars*8, 16*Stars);
			RenderTools()->DrawSprite(Position.x+12, Position.y-35+Stars*8, 13*Stars);
			Graphics()->SetColor(1, 1, 1, 1);
		}
		const float Ring = RenderInfo.m_VoltPose.m_Ring;
		if(Ring > 0)
		{
			RenderTools()->SelectSprite(SPRITE_FLUX_ARC);
			Graphics()->SetColor(1, 1, 1, Ring*0.58f);
			IGraphics::CQuadItem Wave(Position.x, Position.y+14, 68-28*Ring, 11);
			Graphics()->QuadsDraw(&Wave, 1);
			Graphics()->SetColor(1, 1, 1, 1);
		}
		Graphics()->QuadsSetRotation(State.GetAttach()->m_Angle*pi*2+Angle);

		// normal weapons
		const int Weapon = clamp(Player.m_Weapon, 0, NUM_WEAPONS-1);
		RenderTools()->SelectSprite(g_pData->m_Weapons.m_aId[Weapon].m_pSpriteBody, Direction.x < 0 ? SPRITE_FLAG_FLIP_Y : 0);

		vec2 p;
		if(Player.m_Weapon == WEAPON_HAMMER)
		{
			// Static position for hammer
			p = Position + vec2(State.GetAttach()->m_X, State.GetAttach()->m_Y);
			p.y += g_pData->m_Weapons.m_aId[Weapon].m_Offsety;
			const float Swing = -pi/2 + (Direction.x < 0 ? -1 : 1) * (State.GetAttach()->m_Angle*pi*2+RenderInfo.m_VoltPose.m_Swing);
			Graphics()->QuadsSetRotation(Swing);
			if(Direction.x < 0)
				p.x -= g_pData->m_Weapons.m_aId[Weapon].m_Offsetx;
			RenderTools()->DrawSprite(p.x, p.y, g_pData->m_Weapons.m_aId[Weapon].m_VisualSize);

			const float Phase = (Client()->GameTick() - Player.m_AttackTick + s_LastIntraTick) / 7.0f;
			if(Player.m_AttackTick > 0 && Phase >= 0 && Phase < 1)
			{
				const vec2 Core = p + direction(Swing) * 25.0f;
				Graphics()->SetColor(1, 1, 1, 0.68f * sinf(Phase*pi));
				RenderTools()->SelectSprite(SPRITE_FLUX_ARC);
				RenderTools()->DrawSprite(Core.x, Core.y, 86.0f);
			}
		}
		else if(Player.m_Weapon == WEAPON_NINJA)
		{
			p = Position;
			p.y += g_pData->m_Weapons.m_aId[Weapon].m_Offsety;

			if(Direction.x < 0)
			{
				Graphics()->QuadsSetRotation(-pi/2-State.GetAttach()->m_Angle*pi*2);
				p.x -= g_pData->m_Weapons.m_aId[Weapon].m_Offsetx;
				m_pClient->m_pEffects->PowerupShine(p+vec2(32,0), vec2(32,12));
			}
			else
			{
				Graphics()->QuadsSetRotation(-pi/2+State.GetAttach()->m_Angle*pi*2);
				m_pClient->m_pEffects->PowerupShine(p-vec2(32,0), vec2(32,12));
			}
			RenderTools()->DrawSprite(p.x, p.y, g_pData->m_Weapons.m_aId[Weapon].m_VisualSize);

			// HADOKEN
			if((Client()->GameTick()-Player.m_AttackTick) <= (SERVER_TICK_SPEED / 6) && g_pData->m_Weapons.m_aId[Weapon].m_NumSpriteMuzzles)
			{
				const int IteX = random_int() % g_pData->m_Weapons.m_aId[Weapon].m_NumSpriteMuzzles;
				static int s_LastIteX = IteX;
				if(UpdateSingleAnimationFrame)
					s_LastIteX = IteX;

				if(g_pData->m_Weapons.m_aId[Weapon].m_aSpriteMuzzles[s_LastIteX])
				{
					const vec2 Dir = normalize(vec2(pPlayerChar->m_X,pPlayerChar->m_Y) - vec2(pPrevChar->m_X, pPrevChar->m_Y));
					p = Position - Dir * g_pData->m_Weapons.m_aId[Weapon].m_Muzzleoffsetx;
					Graphics()->QuadsSetRotation(angle(Dir));
					RenderTools()->SelectSprite(g_pData->m_Weapons.m_aId[Weapon].m_aSpriteMuzzles[s_LastIteX], 0);
					RenderTools()->DrawSprite(p.x, p.y, 160.0f);
				}
			}
		}
		else
		{
			// Extra recoil moves the painted weapon and glove together. Keep the muzzle at p.
			const float RecoilTick = (Client()->GameTick() - Player.m_AttackTick + s_LastIntraTick)/5.0f;
			const float Recoil = RecoilTick < 1.0f ? sinf(RecoilTick*pi) : 0.0f;
			p = Position + Direction * (g_pData->m_Weapons.m_aId[Weapon].m_Offsetx - Recoil * 10.0f);
			p.y += g_pData->m_Weapons.m_aId[Weapon].m_Offsety;
			const vec2 Grip = p-Direction*RenderInfo.m_VoltPose.m_Recoil;
			RenderTools()->DrawSprite(Grip.x, Grip.y, g_pData->m_Weapons.m_aId[Weapon].m_VisualSize);
		}

		if(Player.m_Weapon == WEAPON_GRENADE)
		{
			const float Phase = (Client()->GameTick() - Player.m_AttackTick + s_LastIntraTick) / 4.0f;
			if(Player.m_AttackTick > 0 && Phase >= 0 && Phase < 1)
			{
				const vec2 Muzzle = p + Direction * 56.0f;
				Graphics()->SetColor(1, 1, 1, 1.0f - Phase);
				RenderTools()->SelectSprite(SPRITE_FLUX_FLASH, Direction.x < 0 ? SPRITE_FLAG_FLIP_Y : 0);
				RenderTools()->DrawSprite(Muzzle.x, Muzzle.y, 40.0f);
			}
		}
		else if(Player.m_Weapon == WEAPON_GUN || Player.m_Weapon == WEAPON_SHOTGUN)
		{
			// check if we're firing stuff
			if(g_pData->m_Weapons.m_aId[Weapon].m_NumSpriteMuzzles)
			{
				const float MuzzleTick = Client()->GameTick() - Player.m_AttackTick + s_LastIntraTick;
				const int IteX = random_int() % g_pData->m_Weapons.m_aId[Weapon].m_NumSpriteMuzzles;
				static int s_LastIteX = IteX;
				if(UpdateSingleAnimationFrame)
					s_LastIteX = IteX;

				if(MuzzleTick < g_pData->m_Weapons.m_aId[Weapon].m_Muzzleduration && g_pData->m_Weapons.m_aId[Weapon].m_aSpriteMuzzles[s_LastIteX])
				{
					const bool FlipY = Direction.x < 0.0f;
					const float OffsetY = g_pData->m_Weapons.m_aId[Weapon].m_Muzzleoffsety * (FlipY ? 1 : -1);
					const vec2 MuzzlePos = p + Direction * g_pData->m_Weapons.m_aId[Weapon].m_Muzzleoffsetx + vec2(-Direction.y, Direction.x) * OffsetY;
					RenderTools()->SelectSprite(g_pData->m_Weapons.m_aId[Weapon].m_aSpriteMuzzles[s_LastIteX], FlipY ? SPRITE_FLAG_FLIP_Y : 0);
					RenderTools()->DrawSprite(MuzzlePos.x, MuzzlePos.y, g_pData->m_Weapons.m_aId[Weapon].m_VisualSize);
				}
			}
		}
		Graphics()->QuadsEnd();

		p -= Direction*RenderInfo.m_VoltPose.m_Recoil;
		switch(Player.m_Weapon)
		{
			case WEAPON_GUN: RenderTools()->RenderTeeHand(&RenderInfo, p, Direction, -3*pi/4, vec2(-15, 4)); break;
			case WEAPON_SHOTGUN: RenderTools()->RenderTeeHand(&RenderInfo, p, Direction, -pi/2, vec2(-5, 4)); break;
			case WEAPON_GRENADE: RenderTools()->RenderTeeHand(&RenderInfo, p, Direction, -pi/2, vec2(-4, 7)); break;
		}

	}

	// render the "shadow" tee
	if(m_pClient->m_LocalClientID == ClientID && Config()->m_Debug)
	{
		vec2 GhostPosition = mix(vec2(pPrevChar->m_X, pPrevChar->m_Y), vec2(pPlayerChar->m_X, pPlayerChar->m_Y), Client()->IntraGameTick());
		CTeeRenderInfo Ghost = RenderInfo;
		for(int p = 0; p < NUM_SKINPARTS; p++)
			Ghost.m_aColors[p].a *= 0.5f;
		RenderTools()->RenderTee(&State, &Ghost, Player.m_Emote, Direction, GhostPosition); // render ghost
	}

	RenderTools()->RenderTee(&State, &RenderInfo, Player.m_Emote, Direction, Position);

	if(pPlayerInfo->m_PlayerFlags&PLAYERFLAG_CHATTING)
	{
		Graphics()->TextureSet(g_pData->m_aImages[IMAGE_EMOTICONS].m_Id);
		Graphics()->QuadsBegin();
		RenderTools()->SelectSprite(SPRITE_DOTDOT);
		IGraphics::CQuadItem QuadItem(Position.x + 24, Position.y - 40, 64,64);
		Graphics()->QuadsDraw(&QuadItem, 1);
		Graphics()->QuadsEnd();
	}

	CGameClient::CClientData *pClientData = &m_pClient->m_aClients[ClientID];
	if(pClientData->m_EmoticonStart != -1 && pClientData->m_Emoticon >= 0 && pClientData->m_Emoticon < NUM_EMOTICONS)
	{
		// adjust start tick if world paused; not if demo paused because ticks are synchronized with demo
		static int s_LastGameTick = Client()->GameTick();
		if(m_pClient->IsWorldPaused())
			pClientData->m_EmoticonStart += Client()->GameTick() - s_LastGameTick;
		s_LastGameTick = Client()->GameTick();

		const float TotalEmoteLifespan = 2 * Client()->GameTickSpeed();
		const float SinceStart = (Client()->GameTick() - pClientData->m_EmoticonStart) / (float)Client()->GameTickSpeed();
		const float FromEnd = (pClientData->m_EmoticonStart + TotalEmoteLifespan - Client()->GameTick()) / (float)Client()->GameTickSpeed();
		if(SinceStart > 0.0f && FromEnd > 0.0f)
		{
			const float Size = 64.0f;
			const float Alpha = FromEnd < 0.2f ? FromEnd / 0.2f : 1.0f;
			const float HeightFactor = SinceStart < 0.1f ? SinceStart / 0.1f : 1.0f;
			const float Wiggle = SinceStart < 0.2f ? SinceStart / 0.2f : 0.0f;

			Graphics()->TextureSet(g_pData->m_aImages[IMAGE_EMOTICONS].m_Id);
			Graphics()->QuadsBegin();
			Graphics()->QuadsSetRotation(pi/6*sinf(5*Wiggle));
			Graphics()->SetColor(Alpha, Alpha, Alpha, Alpha);
			RenderTools()->SelectSprite(SPRITE_OOP + pClientData->m_Emoticon); // pClientData->m_Emoticon is an offset from the first emoticon
			IGraphics::CQuadItem QuadItem(Position.x, Position.y - 23 - Size * HeightFactor / 2.0f, Size, Size * HeightFactor);
			Graphics()->QuadsDraw(&QuadItem, 1);
			Graphics()->QuadsEnd();
		}
	}
}

void CPlayers::OnRender()
{
	if(Client()->State() < IClient::STATE_ONLINE)
		return;

	static const CNetObj_PlayerInfo *s_apInfo[MAX_CLIENTS];
	static CTeeRenderInfo s_aRenderInfo[MAX_CLIENTS];

	// update RenderInfo for ninja
	bool IsTeamplay = (m_pClient->m_GameInfo.m_GameFlags&GAMEFLAG_TEAMS) != 0;
	for(int i = 0; i < MAX_CLIENTS; ++i)
	{
		if(!m_pClient->m_Snap.m_aCharacters[i].m_Active)
		{
			m_aMotion[i] = CVoltMotion();
			m_aHit[i] = CHit();
			continue;
		}

		s_apInfo[i] = (const CNetObj_PlayerInfo *)Client()->SnapFindItem(IClient::SNAP_CURRENT, NETOBJTYPE_PLAYERINFO, i);
		s_aRenderInfo[i] = m_pClient->m_aClients[i].m_RenderInfo;

		if(m_pClient->m_Snap.m_aCharacters[i].m_Cur.m_Weapon == WEAPON_NINJA)
		{
			// change the skin for the player to the ninja
			int Skin = m_pClient->m_pSkins->Find("x_ninja", true);
			if(Skin != -1)
			{
				const CSkins::CSkin *pNinja = m_pClient->m_pSkins->Get(Skin);
				s_aRenderInfo[i].m_Alien = false;
				s_aRenderInfo[i].m_VoltTexture.Invalidate();
				for(int p = 0; p < NUM_SKINPARTS; p++)
				{
					if(IsTeamplay)
					{
						s_aRenderInfo[i].m_aTextures[p] = pNinja->m_apParts[p]->m_ColorTexture;
						int ColorVal = m_pClient->m_pSkins->GetTeamColor(true, pNinja->m_aPartColors[p], m_pClient->m_aClients[i].m_Team, p);
						s_aRenderInfo[i].m_aColors[p] = m_pClient->m_pSkins->GetColorV4(ColorVal, p==SKINPART_MARKING);
					}
					else if(pNinja->m_aUseCustomColors[p])
					{
						s_aRenderInfo[i].m_aTextures[p] = pNinja->m_apParts[p]->m_ColorTexture;
						s_aRenderInfo[i].m_aColors[p] = m_pClient->m_pSkins->GetColorV4(pNinja->m_aPartColors[p], p==SKINPART_MARKING);
					}
					else
					{
						s_aRenderInfo[i].m_aTextures[p] = pNinja->m_apParts[p]->m_OrgTexture;
						s_aRenderInfo[i].m_aColors[p] = vec4(1.0f, 1.0f, 1.0f, 1.0f);
					}
				}
			}
		}
	}

	// render other players in two passes, first pass we render the other, second pass we render our self
	for(int p = 0; p < 4; p++)
	{
		for(int i = 0; i < MAX_CLIENTS; i++)
		{
			// only render active characters
			if(!m_pClient->m_Snap.m_aCharacters[i].m_Active || !s_apInfo[i])
				continue;

			//
			bool Local = m_pClient->m_LocalClientID == i;
			if((p % 2) == 0 && Local) continue;
			if((p % 2) == 1 && !Local) continue;

			CNetObj_Character *pPrevChar = &m_pClient->m_Snap.m_aCharacters[i].m_Prev;
			CNetObj_Character *pCurChar = &m_pClient->m_Snap.m_aCharacters[i].m_Cur;

			if(p<2)
			{
				RenderHook(
						pPrevChar,
						pCurChar,
						&s_aRenderInfo[i],
						i
					);
			}
			else
			{
				RenderPlayer(
						pPrevChar,
						pCurChar,
						s_apInfo[i],
						&s_aRenderInfo[i],
						i
					);
			}
		}
	}
}
