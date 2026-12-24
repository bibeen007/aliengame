// Per-reactor simulation adapter. The match supplies read-only peers after
// movement, then commits each contact once, after all six sweeps.
namespace Ctf
{
constexpr int Slots = 6;
bool Active, Carry;
float Motor = 1;
vec2 Previous, From;
bool Casting;
CVoltPose Pose;
float Peers[Slots][16];
// 0 presence (1 friend, 2 foe), 1..6 previous/current/velocity,
// 7..10 shield/aim/tether. Outputs 11..15 damage, blocked HP, dx, dy, reaction.
Shield::CGuard Cover(const float *P)
{
	Shield::CGuard G;
	G.m_Aim = vec2(P[8],P[9]);
	if(P[7]) G.m_Phase = Shield::EPhase::ACTIVE;
	return G;
}

void Trace(Shield::CContact &Hit, vec2 A, vec2 B, float Radius, Shield::EAttack Kind)
{
	for(int i=0;i<Slots;i++)
	{
		auto P = Peers[i];
		if(P[0]!=2) continue;
		Hit.Consider(i,Cover(P),A-vec2(P[1],P[2]),B-vec2(P[3],P[4]),Radius,Kind);
	}
}

void Splash(const Bubble::CBomb &Bomb)
{
	for(auto &P : Peers)
	{
		if(!P[0]) continue;
		CCharacterCore Target = Player;
		Target.m_Pos = vec2(P[3],P[4]);
		Target.m_Vel = vec2(P[5],P[6]);
		const bool Ally = P[0]==1;
		const auto Effect = Bubble::Apply(Bomb,Target,Cover(P),Collision,
			Ally ? Bubble::AllyDamage : Bubble::Damage, Ally ? Bubble::AllyScale : 1,P[10]!=0);
		P[11] += Effect.m_Damage;
		if(Effect.m_Blocked && !Ally)
		{
			CCharacterCore Open = Target;
			P[12] += Bubble::Apply(Bomb,Open,Shield::CGuard(),Collision,Bubble::Damage,1,false).m_Damage;
		}
		P[13] += Target.m_Vel.x-P[5];
		P[14] += Target.m_Vel.y-P[6];
		if(Effect.m_Push) P[15]=2;
	}
}
}
