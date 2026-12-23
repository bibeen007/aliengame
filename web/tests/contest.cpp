// Test reactor only. No fixture exports in the game build.
#include "../bridge.cpp"
API(contest) int contest()
{
	// Real Outpost tiles. Both actors cross the first station in one step.
	const vec2 P(130*32+16,70*32+16);
	Practice = ENEMY;
	HP = PartnerHP = 60;
	Player.m_Pos = Partner.m_Pos = P + vec2(30,0);
	Collect(P-vec2(30,0),P-vec2(30,0));
	if(HP != 85 || PartnerHP != 60 || Resources[0].m_Owner != 0) return 1;
	for(int i=0;i<749;++i) Resources[0].Advance();
	Resources[0].Try(1,Economy::Outpost[0],P,P,PartnerHP,PartnerHP);
	if(PartnerHP != 60) return 2;
	Resources[0].Advance();
	HP = Economy::MaxHP;
	Collect(P,P);
	if(PartnerHP != 85 || Resources[0].m_Owner != 1) return 3;
	// A station embedded in the ledge must not grant HP across the surface.
	CResource Wall = {};
	const Economy::CSpot Behind = {Economy::HEALTH,127,71};
	Wall.Try(1,Behind,P,P,PartnerHP,PartnerHP);
	const vec2 Edge(127*32+16,71*32-5);
	Wall.Try(1,Behind,Edge,Edge,PartnerHP,PartnerHP);
	if(PartnerHP != 85 || Wall.m_Wait) return 4;
	int Empty = 0;
	const auto &Box = Economy::Outpost[2];
	const vec2 Ammo(Box.m_X*32+16,Box.m_Y*32+16);
	Resources[2].Try(0,Box,Ammo,Ammo,0,Empty);
	if(Empty || Resources[2].m_Wait) return 5;
	Resources[2].Try(0,Box,Ammo,Ammo,HP,Empty);
	if(Empty != 4 || Resources[2].m_Wait != 500) return 6;
	for(int i=0;i<500;++i) Resources[2].Advance();
	if(Resources[2].m_Wait) return 7;
	return 0;
}
