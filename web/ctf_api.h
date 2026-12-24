// Match-only exports. Training does not use these operations.
API(ctfRespawnTicks) int ctfRespawnTicks() { return Shield::Ticks(Economy::RespawnMs); }
API(peers) float *peers() { return Ctf::Peers[0]; }
API(ctfStock) int *ctfStock() { return &Resources[0].m_Wait; }
static_assert(sizeof(CResource)==sizeof(int)*4,"shared resource layout");

API(place) void place(float X,float Y)
{
	Player.m_Pos=vec2(X,Y);
	Player.m_Vel=vec2(0,0);
	Player.m_Death=false;
	Player.m_HookState=HOOK_IDLE;
	Player.m_HookedPlayer=-1;
	Player.m_HookPos=Player.m_Pos;
	Line.Clear();
	Snapshot(Ctf::Pose);
}

API(ctfSpawn) void ctfSpawn(float X,float Y,int Now)
{
	Ctf::Active=true;
	Ctf::Carry=false;
	Guard={};
	Gun={};
	Cannon={};
	Swing={};
	HP=Economy::MaxHP;
	Respawn=0;
	Equipped=HAMMER;
	reset();
	Tick=Now;
	Ctf::Pose=CVoltPose();
	place(X,Y);
}

API(carrier) void carrier(int On,float Scale)
{
	Ctf::Carry=On!=0;
	Ctf::Motor=Scale;
	if(On)
	{
		Guard.Lower();
		SinceSwing=1000;
	}
	Snapshot(Ctf::Pose);
}

API(ctfResolve) void ctfResolve()
{
	if(HP && Ctf::Casting)
	{
		Shield::CContact Hit;
		Ctf::Trace(Hit,Ctf::From,Player.m_HookPos,0,Shield::EAttack::HOOK);
		if(Hit.m_Response==Shield::EResponse::RETRACT)
		{
			Player.m_HookPos=Ctf::From+(Player.m_HookPos-Ctf::From)*Hit.m_Time;
			Player.m_HookState=HOOK_RETRACT_START;
			Player.m_HookedPlayer=-1;
			Line.Clear();
		}
	}
	if(HP && SinceSwing==Hammer::ContactTick && !Ctf::Carry && !Guard.Active())
	{
		for(auto &P : Ctf::Peers)
		{
			if(!P[0]) continue;
			CCharacterCore Target=Player;
			Target.m_Pos=vec2(P[3],P[4]);
			Target.m_Vel=vec2(P[5],P[6]);
			const auto Hit=Hammer::Strike(Player,Target,Ctf::Cover(P),Swing.m_Aim,Collision);
			if(!Hit.m_Hit) continue;
			Contact=Hit;
			SinceContact=0;
			Received=false;
			P[13]+=Target.m_Vel.x-P[5];
			P[14]+=Target.m_Vel.y-P[6];
			P[15]=1;
		}
	}
	AdvanceShots(Ctf::Previous,vec2(0,0));
	AdvanceBubbles(false,vec2(0,0),Ctf::Previous,vec2(0,0));
	Snapshot(Ctf::Pose);
}

API(ctfApply) void ctfApply(int Damage,float X,float Y,int Reaction,int Blocked,int Delay)
{
	if(Blocked) Report(1,Player.m_Pos+Guard.m_Aim*Shield::Radius);
	if(Reaction)
	{
		Received=true;
		SinceContact=0;
		Contact.m_Impulse=vec2(X,Y);
		Contact.m_Point=Player.m_Pos;
	}
	Player.m_Vel+=vec2(X,Y);
	if((X || Y) && length(Player.m_Vel)>Hammer::MaxSpeed) Player.m_Vel=normalize(Player.m_Vel)*Hammer::MaxSpeed;
	HP=maximum(0,HP-Damage);
	if(!HP)
	{
		Respawn=Delay;
		for(auto &Bomb : Bombs) Bomb={};
		for(auto &Bolt : Bolts) Bolt.m_Age=0;
		memset(Shots,0,sizeof(Shots));
		memset(Bubbles,0,sizeof(Bubbles));
		Guard.Lower();
		Line.Clear();
		Player.m_HookState=HOOK_IDLE;
		SinceSwing=1000;
	}
	Snapshot(Ctf::Pose);
}

API(ctfCollect) void ctfCollect(int First, int Id)
{
	if(First) for(auto &R:Resources) R.Advance();
	int *Local[]={&HP,&Gun.m_Ammo,&Cannon.m_Ammo};
	for(int i=0;i<Economy::Count;++i)
	{
		const auto &Spot=Economy::Outpost[i];
		Resources[i].Try(Id,Spot,Ctf::Previous,Player.m_Pos,HP,*Local[Spot.m_Type]);
	}
	Snapshot(Ctf::Pose);
}
