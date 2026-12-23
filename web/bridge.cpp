// AlienGame solo adapter. The four engine translation units are built unchanged.
#include <game/gamecore.h>
#include <game/layers.h>
#include <game/client/volt.h>
#include <string.h>

#ifdef __wasm__
#define API(name) extern "C" __attribute__((export_name(#name)))
// All engine objects here have static storage. No kernel or filesystem in WASM.
void operator delete(void *) noexcept { __builtin_trap(); }
#else
#define API(name) extern "C"
#endif
extern "C" void mem_zero(void *p, unsigned size) { memset(p, 0, size); }

namespace
{
constexpr int W = 270, H = 120;
class CGameMap : public IMap
{
public:
	CMapItemGroup m_Group = {};
	CMapItemLayerTilemap m_Layer = {};
	CTile m_aTiles[W*H] = {};
	unsigned char m_aIndices[W*H] = {};

	void *GetData(int) override { return m_aTiles; }
	void *GetDataSwapped(int n) override { return GetData(n); }
	void UnloadData(int) override {}
	void *GetItem(int n, int *, int *) override
	{
		return n == 0 ? static_cast<void *>(&m_Group) : static_cast<void *>(&m_Layer);
	}
	void GetType(int Type, int *pStart, int *pNum) override
	{
		*pStart = Type == MAPITEMTYPE_LAYER ? 1 : 0;
		*pNum = Type == MAPITEMTYPE_GROUP || Type == MAPITEMTYPE_LAYER;
	}
	void *FindItem(int, int) override { return nullptr; }
	int NumItems() override { return 2; }
};

CGameMap Map;
CLayers Layers;
CCollision Collision;
CWorldCore World;
CCharacterCore Player;
CVoltMotion Motion;
int Tick, LastShot;
float State[32];
vec2 Spawn;

// Local training only. The core still owns hook flight, map tests and release.
// A unilateral damped spring changes radial velocity, never the tangent.
bool Pendulum = true;
float RestLength = 0;

void PullRope()
{
	if(Player.m_HookState != HOOK_GRABBED)
	{
		RestLength = 0;
		return;
	}
	const vec2 Delta = Player.m_HookPos - Player.m_Pos;
	const float Distance = length(Delta);
	if(!RestLength)
		RestLength = maximum(46.0f, Distance * 0.55f);
	if(Distance <= RestLength)
		return;
	const vec2 Axis = Delta / Distance;
	const float Closing = dot(Player.m_Vel, Axis);
	const float Limit = minimum(float(World.m_Tuning.m_HookDragAccel),
		float(World.m_Tuning.m_HookDragSpeed) - Closing);
	const float Tension = 0.07f * (Distance - RestLength) - 0.34f * Closing;
	Player.m_Vel += Axis * maximum(0.0f, minimum(Limit, Tension));
}

struct CBolt
{
	vec2 m_Start, m_Dir;
	int m_Age;
};
CBolt Bolts[20];
float Shots[20][5];

bool Grounded()
{
	const float Half = Player.PHYS_SIZE/2;
	return Collision.CheckPoint(Player.m_Pos+vec2(-Half, Half+5)) ||
		Collision.CheckPoint(Player.m_Pos+vec2(Half, Half+5));
}

void Shoot(vec2 Aim)
{
	for(auto &Bolt : Bolts)
	{
		if(Bolt.m_Age) continue;
		vec2 p = Player.m_Pos+Aim*(Player.PHYS_SIZE*0.75f);
		Bolt.m_Start = vec2(round_to_int(p.x), round_to_int(p.y));
		Bolt.m_Dir = vec2(round_to_int(Aim.x*100)/100.0f, round_to_int(Aim.y*100)/100.0f);
		Bolt.m_Age = 1;
		LastShot = Tick;
		break;
	}
}

void AdvanceShots()
{
	for(int i = 0; i < 20; ++i)
	{
		CBolt &Bolt = Bolts[i];
		float *s = Shots[i];
		s[4] = 0;
		if(!Bolt.m_Age) continue;
		const auto &Tune = World.m_Tuning;
		auto At = [&](int k) {
			return CalcPos(Bolt.m_Start, Bolt.m_Dir, Tune.m_GunCurvature, Tune.m_GunSpeed, k/50.0f);
		};
		vec2 a = At(Bolt.m_Age-1), b = At(Bolt.m_Age);
		bool Hit = Collision.IntersectLine(a, b, &b, nullptr) != 0;
		s[0] = a.x; s[1] = a.y; s[2] = b.x; s[3] = b.y; s[4] = Hit ? 2 : 1;
		if(Hit || ++Bolt.m_Age > Tune.m_GunLifetime*50)
			Bolt.m_Age = 0;
	}
}

void Snapshot(const CVoltPose &Pose)
{
	const float Values[] = {
		Player.m_Pos.x, Player.m_Pos.y, Player.m_Vel.x, Player.m_Vel.y,
		Player.m_HookPos.x, Player.m_HookPos.y, float(Player.m_HookState),
		float(Player.m_TriggeredEvents), float(Player.m_Jumped), float(Grounded()),
		float(Pose.m_Face), Pose.m_Stretch, Pose.m_Tilt, Pose.m_Shear, Pose.m_Follow,
		Pose.m_Boot, Pose.m_Slide, Pose.m_Blink, Pose.m_Brow, Pose.m_Jaw, Pose.m_Gum,
		Pose.m_Kick, Pose.m_Recoil, Pose.m_Dust, Pose.m_Trail, Pose.m_Ring, Pose.m_Stars,
		float(Tick-LastShot), float(Tick),
		maximum(0.0f, RestLength - distance(Player.m_HookPos, Player.m_Pos))
	};
	static_assert(sizeof(Values) <= sizeof(State), "State buffer");
	memcpy(State, Values, sizeof(Values));
}
}

// Stable packed views over WebAssembly memory. See README.md for the field order.
API(indices) unsigned char *indices() { return Map.m_aIndices; }
API(state) float *state() { return State; }
API(shots) float *shots() { return Shots[0]; }

API(pendulum) void pendulum(int Enabled)
{
	Pendulum = Enabled != 0;
	RestLength = 0;
}

API(reset) void reset()
{
	Player.Reset();
	RestLength = 0;
	Player.m_Input = {};
	Player.m_Pos = Spawn;
	Motion = CVoltMotion();
	Tick = 0;
	LastShot = -500;
	for(auto &Bolt : Bolts) Bolt.m_Age = 0;
	memset(Shots, 0, sizeof(Shots));
	Snapshot(CVoltPose());
}

API(init) int init(int Count)
{
	if(Count != W*H) return 0;
	Map.m_Group.m_NumLayers = 1;
	Map.m_Layer.m_Width = W;
	Map.m_Layer.m_Height = H;
	Map.m_Layer.m_Layer.m_Type = LAYERTYPE_TILES;
	Map.m_Layer.m_Flags = TILESLAYERFLAG_GAME;
	int Start = -1;
	for(int i = 0; i < Count; i++)
	{
		Map.m_aTiles[i].m_Index = Map.m_aIndices[i];
		if(Start < 0 && Map.m_aIndices[i] == ENTITY_OFFSET+ENTITY_SPAWN_RED)
			Start = i;
	}
	if(Start < 0) return 0;
	Spawn = vec2((Start%W)*32+16, (Start/W)*32+16);
	Layers.Init(nullptr, &Map);
	Collision.Init(&Layers);
	World.m_apCharacters[0] = &Player;
	Player.Init(&World, &Collision);
	reset();
	return 1;
}

API(step) int step(int Move, int Jump, int Hook, int X, int Y, int Fire)
{
	if(!X && !Y) Y = -1;
	auto &Input = Player.m_Input;
	Input.m_Direction = clamp(Move, -1, 1);
	Input.m_Jump = Jump;
	Input.m_Hook = Hook;
	Input.m_TargetX = X;
	Input.m_TargetY = Y;
	vec2 Aim = normalize(vec2(X,Y));
	const vec2 Before = Player.m_Vel;
	Tick++;
	AdvanceShots();
	if(Fire && Tick-LastShot >= 125*50/1000) Shoot(Aim);
	const auto Drag = World.m_Tuning.m_HookDragAccel;
	if(Pendulum)
		World.m_Tuning.m_HookDragAccel = 0;
	Player.Tick(true);
	World.m_Tuning.m_HookDragAccel = Drag;
	if(Pendulum)
		PullRope();
	Player.AddDragVelocity();
	Player.ResetDragVelocity();
	Player.Move();
	Player.Quantize();
	const vec2 Pos = Player.m_Pos;
	if(Player.m_Death || Pos.y > H*32+128 || Pos.x < -128 || Pos.x > W*32+128)
	{
		reset();
		return 1;
	}

	CVoltInput In;
	In.m_X = Player.m_Vel.x;
	In.m_Y = Player.m_Vel.y;
	In.m_AimX = Aim.x;
	In.m_AimY = Aim.y;
	In.m_JumpBits = Player.m_Jumped;
	In.m_InAir = !Grounded();
	In.m_Jump = Player.m_TriggeredEvents & COREEVENTFLAG_GROUND_JUMP;
	In.m_AirJump = Player.m_TriggeredEvents & COREEVENTFLAG_AIR_JUMP;
	In.m_Flying = Player.m_HookState == HOOK_FLYING;
	In.m_Hooked = Player.m_HookState == HOOK_GRABBED;
	if(In.m_Hooked)
	{
		vec2 Pull = Player.m_HookPos-Pos;
		Pull = Pull/maximum(length(Pull), 80.0f);
		In.m_PullX = Pull.x;
		In.m_PullY = Pull.y;
	}
	In.m_Weapon = CVoltInput::RIFLE;
	In.m_SinceAttack = (Tick-LastShot)/50.0f;
	In.m_Landing = Before.y;
	if(fabsf(Before.x)>8 && fabsf(In.m_X)<1 && Collision.CheckPoint(Pos.x+sign(Before.x)*16,Pos.y))
		In.m_Wall = Before.x;
	if(Before.y < -8 && In.m_Y >= 0 && Collision.CheckPoint(Pos.x,Pos.y-16))
		In.m_Ceiling = -Before.y;
	Snapshot(Motion.Update(In, Tick/50.0f, false));
	return 0;
}
