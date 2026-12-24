// AlienGame solo adapter. The four engine translation units are built unchanged.
#include <game/gamecore.h>
#include <game/layers.h>
#include <game/client/volt.h>
#include <string.h>
#include "shield.h"
#include "rope.h"
#include "hammer.h"
#include "launcher.h"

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
Blaster::CWeapon Gun;
int PartnerHP;
float Magazine[8];
Hammer::CSwing Swing, ReturnSwing;
Hammer::CHit Contact;
int SinceContact = 1000, SinceSwing = 1000;
enum EEquipment { BLASTER, HAMMER, BUBBLE };
EEquipment Equipped = BLASTER;
bool Received = false;
Bubble::CWeapon Cannon;
Bubble::CBomb Bombs[Bubble::Slots];
int SinceLaunch = 1000;
float Chamber[12], Bubbles[Bubble::Slots][12];
float ContactStart = 0;
float Mallet[28];
CWorldCore SparWorld;
CCharacterCore Partner;
Shield::CGuard PartnerGuard;
enum EPractice { NONE, ENEMY, ALLY, FRONT, BACK, RETURN };
int Practice = NONE;
constexpr int LaneX = 103 * 32 + 16, LaneY = 73 * 32 - 15;
constexpr int Spacing = 84;
float State[34];
vec2 Spawn;
int HP = Economy::MaxHP, Respawn, PartnerRespawn;
int PartnerGun, PartnerCannon;
bool Central;
vec2 StartPosition() { return Central ? vec2(134*32+16,70*32+16) : Spawn; }

struct CResource
{
	int m_Wait, m_Amount, m_Owner, m_Age;
	void Advance()
	{
		m_Amount = 0;
		m_Owner = -1;
		if(m_Wait) --m_Wait;
		m_Age = m_Wait ? 0 : minimum(50, m_Age+1);
	}

	// Call in stable actor order. Commit the timer before checking the next actor.
	void Try(int Id, const Economy::CSpot &Spot, vec2 From, vec2 To, int Health, int &Value)
	{
		const auto &Rule = Economy::Rules[Spot.m_Type];
		if(!Health || m_Wait || Value >= Rule.m_Max) return;
		const vec2 Point(Spot.m_X*32+16, Spot.m_Y*32+16);
		const vec2 Delta = To-From;
		const float T = clamp(dot(Point-From,Delta)/maximum(dot(Delta,Delta),0.001f),0.f,1.f);
		const vec2 Near = From+Delta*T;
		if(distance(Near,Point) > Player.PHYS_SIZE/2+12 ||
			Collision.IntersectLine(Near,Point,nullptr,nullptr)) return;
		m_Amount = minimum(Rule.m_Add,Rule.m_Max-Value);
		Value += m_Amount;
		m_Owner = Id;
		m_Wait = Shield::Ticks(Rule.m_DelayMs);
	}
};
CResource Resources[Economy::Count];
float Supplies[4+8*Economy::Count];

void Collect(vec2 Previous, vec2 PreviousPartner)
{
	int *Local[] = {&HP,&Gun.m_Ammo,&Cannon.m_Ammo};
	int *Other[] = {&PartnerHP,&PartnerGun,&PartnerCannon};
	for(int i=0; i<Economy::Count; ++i)
	{
		const auto &Spot = Economy::Outpost[i];
		Resources[i].Try(0,Spot,Previous,Player.m_Pos,HP,*Local[Spot.m_Type]);
		if(Practice)
			Resources[i].Try(1,Spot,PreviousPartner,Partner.m_Pos,PartnerHP,*Other[Spot.m_Type]);
	}
}

void SupplySnapshot()
{
	Supplies[0]=HP;
	Supplies[1]=Economy::MaxHP;
	Supplies[2]=Respawn;
	Supplies[3]=Economy::Count;
	for(int i=0; i<Economy::Count; ++i)
	{
		const auto &Spot = Economy::Outpost[i];
		const auto &R = Resources[i];
		float *Out = Supplies+4+i*8;
		Out[0]=Spot.m_Type;
		Out[1]=Spot.m_X*32+16;
		Out[2]=Spot.m_Y*32+16;
		Out[3]=R.m_Wait;
		Out[4]=Shield::Ticks(Economy::Rules[Spot.m_Type].m_DelayMs);
		Out[5]=R.m_Owner;
		Out[6]=R.m_Amount;
		Out[7]=R.m_Age;
	}
}


bool Pendulum = true;
Rope::CLine Line;

struct CBolt
{
	vec2 m_Start, m_Dir;
	int m_Age;
	bool m_Incoming;
};
CBolt Bolts[20];
float Shots[20][5];

bool Grounded()
{
	const float Half = Player.PHYS_SIZE/2;
	return Collision.CheckPoint(Player.m_Pos+vec2(-Half, Half+5)) ||
		Collision.CheckPoint(Player.m_Pos+vec2(Half, Half+5));
}

Shield::CGuard Guard;
float Defense[24] = {Shield::Radius, Shield::CenterOffset, Shield::HalfAngle,
	Shield::AttackDelayMs, Shield::RaiseMs, Shield::FadeMs, Shield::ImpactMs, 1000.0f / SERVER_TICK_SPEED};

// An optional fixed launcher exercises the same contacts without a network peer.
// Isolate it from regular map collisions and from the player's own hook.
CWorldCore DrillWorld;
CCharacterCore Launcher;
bool Drill = false;
int DrillAge = 0;
constexpr int Interval = 75;

void ClearDrill()
{
	DrillAge = 0;
	Launcher.Reset();
	Launcher.m_Input = {};
	Launcher.m_Pos = StartPosition() + vec2(244, -72);
	DrillWorld.m_apCharacters[0] = nullptr;
	for(auto &Bolt : Bolts)
		if(Bolt.m_Incoming) Bolt.m_Age = 0;
	memset(Defense + 14, 0, 4 * sizeof(float));
}

void Report(int Kind, vec2 Point)
{
	Defense[14] = float(Kind);
	Defense[15] = Point.x;
	Defense[16] = Point.y;
	Defense[17] = float(Tick);
}

// Even at maximum lifetime fewer than four pellets can coexist per shooter.
void Shoot(vec2 Aim, vec2 Origin, bool Incoming)
{
	for(auto &Bolt : Bolts)
	{
		if(Bolt.m_Age) continue;
		Bolt = {Origin, Aim, 1, Incoming};
		if(!Incoming) LastShot = Tick;
		return;
	}
}

void AdvanceDrill(vec2 Previous)
{
	if(!Drill) return;
	const int Phase = DrillAge++ % (2 * Interval);
	const vec2 Aim = Previous - Launcher.m_Pos;
	if(Phase == 0 && length(Aim) > Shield::Radius)
	{
		const vec2 D = normalize(Aim);
		Shoot(vec2(round_to_int(D.x * 100), round_to_int(D.y * 100)) * 0.01f, Launcher.m_Pos, true);
	}

	Launcher.m_Input.m_Hook = Phase >= Interval && Phase < Interval + 15;
	if(!Launcher.m_Input.m_Hook)
	{
		DrillWorld.m_apCharacters[0] = nullptr;
		Launcher.m_HookState = HOOK_IDLE;
		Launcher.m_HookedPlayer = -1;
		Launcher.m_HookPos = Launcher.m_Pos;
		return;
	}
	Launcher.m_Input.m_TargetX = round_to_int(Aim.x);
	Launcher.m_Input.m_TargetY = round_to_int(Aim.y);
	if(!Launcher.m_Input.m_TargetX && !Launcher.m_Input.m_TargetY)
		Launcher.m_Input.m_TargetY = -1;
	const int StateBefore = Launcher.m_HookState;
	const vec2 From = StateBefore == HOOK_IDLE ? Launcher.m_Pos : Launcher.m_HookPos;
	Launcher.m_Vel = vec2(0,0);
	Launcher.Tick(true);
	if(StateBefore != HOOK_IDLE && StateBefore != HOOK_FLYING) return;

	// The core has already clipped this flight segment against solid terrain.
	const vec2 To = Launcher.m_HookPos;
	Shield::CContact Hit;
	Hit.Consider(0, Guard, From - Previous, To - Player.m_Pos,
		Player.PHYS_SIZE + 2.0f, Shield::EAttack::HOOK);
	if(Hit.m_Target == -1) return;
	Launcher.m_HookPos = From + (To - From) * Hit.m_Time;
	if(Hit.m_Response == Shield::EResponse::RETRACT)
	{
		Launcher.m_HookState = HOOK_RETRACT_START;
		Launcher.m_HookedPlayer = -1;
		Report(2, Launcher.m_HookPos);
	}
	else
	{
		Launcher.m_HookState = HOOK_GRABBED;
		Launcher.m_HookedPlayer = 0;
		DrillWorld.m_apCharacters[0] = &Player;
		Report(-2, Launcher.m_HookPos);
	}
}

#include "ctf.h"

void AdvanceShots(vec2 Previous, vec2 PreviousPartner)
{
	for(int i = 0; i < 20; ++i)
	{
		CBolt &Bolt = Bolts[i];
		float *s = Shots[i];
		s[4] = 0;
		if(!Bolt.m_Age) continue;
		Shield::CContact Hit;
		vec2 a, b;
		bool Expired;
		const bool Launch = !Bolt.m_Incoming && Bolt.m_Age == 1;
		if(Bolt.m_Incoming)
		{
			// Keep the legacy defense exercise on its original trajectory.
			const auto &Tune = World.m_Tuning;
			auto At = [&](int k) {
				return CalcPos(Bolt.m_Start, Bolt.m_Dir, Tune.m_GunCurvature, Tune.m_GunSpeed, k/50.0f);
			};
			a = At(Bolt.m_Age - 1);
			b = At(Bolt.m_Age);
			vec2 Wall;
			if(Collision.IntersectLine(a, b, &Wall, nullptr))
				Hit.m_Time = distance(a, Wall) / maximum(distance(a, b), 0.001f);
			Hit.Consider(0, Guard, a - Previous, b - Player.m_Pos,
				Player.PHYS_SIZE + 6.0f, Shield::EAttack::PROJECTILE);
			Expired = Bolt.m_Age >= Tune.m_GunLifetime * SERVER_TICK_SPEED;
		}
		else
		{
			// The initial segment tests muzzle clearance. Subsequent steps
			// travel from the muzzle, in world space, without carrier velocity.
			const int Age = Bolt.m_Age - 1;
			const float Step = Blaster::Speed / SERVER_TICK_SPEED;
			const float Travel = minimum(Blaster::Range, Age * Step);
			const vec2 Muzzle = Bolt.m_Start + Bolt.m_Dir * Blaster::Muzzle;
			a = Launch ? Bolt.m_Start : Muzzle + Bolt.m_Dir * ((Age - 1) * Step);
			b = Muzzle + Bolt.m_Dir * Travel;
			Expired = Travel >= Blaster::Range || Age >= Shield::Ticks(Blaster::LifetimeMs);
			Hit.m_Time = Blaster::TerrainTime(Collision, a, b);
			if(Ctf::Active) Ctf::Trace(Hit,a,b,Player.PHYS_SIZE*.5f+Blaster::Radius,Shield::EAttack::PROJECTILE);
			if(Practice && (Practice != ALLY || Blaster::FriendlyDamage) && PartnerHP)
				Hit.Consider(1, PartnerGuard, a - PreviousPartner, b - Partner.m_Pos,
					Partner.PHYS_SIZE * 0.5f + Blaster::Radius, Shield::EAttack::PROJECTILE);
		}
		int Result = 1;
		if(Hit.m_Time <= 1)
		{
			b = a + (b - a) * Hit.m_Time;
			Result = Hit.m_Target < 0 ? 2 : Hit.m_Response == Shield::EResponse::ABSORB ? 3 : 4;
			if(Ctf::Active && Hit.m_Target>=0)
			{
				auto P=Ctf::Peers[Hit.m_Target];
				if(Result==3) P[12]+=Blaster::Damage;
				else
				{
					P[11]+=Blaster::Damage;
					P[13]+=Bolt.m_Dir.x*Blaster::Push;
					P[14]+=Bolt.m_Dir.y*Blaster::Push;
				}
			}
			else if(!Ctf::Active)
			{
				if(Hit.m_Target == 0 && Result == 4) HP = maximum(0, HP-Blaster::Damage);
				if(Hit.m_Target == 0) Report(Result == 3 ? 1 : -1, b);
				if(Hit.m_Target == 1 && Result == 4)
				{
					const int Damage = Practice == ALLY ? Blaster::FriendlyDamage : Blaster::Damage;
					PartnerHP = maximum(0, PartnerHP - Damage);
					Partner.m_Vel += Bolt.m_Dir * Blaster::Push;
				}
			}
		}
		if(Launch && Result == 1) a = b;
		s[0] = a.x; s[1] = a.y; s[2] = b.x; s[3] = b.y; s[4] = float(Result);
		Bolt.m_Age = Result == 1 && !Expired ? Bolt.m_Age + 1 : 0;
	}
}

void LaunchBubble(bool Fire, vec2 Aim, vec2 Previous)
{
	++SinceLaunch;
	for(auto &Bomb : Bombs)
		if(Bomb.m_Phase == Bubble::BURST || Bomb.m_Phase == Bubble::BLOCKED)
			Bomb = {};
	if(Cannon.Tick(Fire, Equipped == BUBBLE && Guard.CanAttack()))
	{
		SinceLaunch = 0;
		// Pool size is derived from worst-case flight + fuse at maximum fire rate.
		for(auto &Bomb : Bombs)
			if(Bomb.m_Phase == Bubble::FREE)
			{
				Bomb = {Bubble::FLYING, 0, Previous, Aim};
				break;
			}
	}
}

void AdvanceBubbles(bool Fire, vec2 Aim, vec2 Previous, vec2 PreviousPartner)
{
	if(!Ctf::Active) LaunchBubble(Fire,Aim,Previous);
	for(int i = 0; i < Bubble::Slots; ++i)
	{
		auto &Bomb = Bombs[i];
		float *p = Bubbles[i];
		p[0] = 0;
		if(Bomb.m_Phase == Bubble::FREE) continue;
		const vec2 From = Bomb.m_Pos;
		Bomb.Advance(Collision, PartnerGuard, Practice && Practice != ALLY && PartnerHP,
			PreviousPartner, Partner.m_Pos, Partner.PHYS_SIZE * .5f, Ctf::Active ? Ctf::Trace : nullptr);
		Bubble::CEffect Self, Other;
		if(Bomb.m_Phase == Bubble::BURST)
		{
			if(Ctf::Active) Ctf::Splash(Bomb);
			Self = Bubble::Apply(Bomb, Player, Guard, Collision, Bubble::SelfDamage,
				Bubble::SelfScale, Line.m_Length > 0);
			if(Practice && PartnerHP)
			{
				const bool Ally = Practice == ALLY;
				Other = Bubble::Apply(Bomb, Partner, PartnerGuard, Collision,
					Ally ? Bubble::AllyDamage : Bubble::Damage, Ally ? Bubble::AllyScale : 1);
				PartnerHP = maximum(0, PartnerHP - Other.m_Damage);
			}
		}
		const float Row[] = {float(Bomb.m_Phase), From.x, From.y, Bomb.m_Pos.x, Bomb.m_Pos.y,
			Bomb.m_Normal.x, Bomb.m_Normal.y, float(Bomb.m_Age), Self.m_Push, Other.m_Push,
			float(Other.m_Damage), float(Self.m_Blocked + Other.m_Blocked * 2)};
		static_assert(sizeof(Row) == sizeof(Bubbles[0]), "Bubble snapshot");
		memcpy(p, Row, sizeof(Row));
	}
}

void ResetPartner()
{
	Partner.Reset();
	PartnerHP = Blaster::TargetHP;
	PartnerRespawn = 0;
	PartnerGun = Blaster::Capacity;
	PartnerCannon = Bubble::Capacity;
	Partner.m_Input = {};
	Partner.m_Pos = vec2(LaneX + Spacing, LaneY);
	PartnerGuard = {};
	ReturnSwing = {};
}

// Separate training core. No new peer, collision proxy or AI in the normal run.
void AdvanceHammer(vec2 Aim, bool Fire)
{
	SinceContact++;
	SinceSwing++;
	const bool SwingNow = Swing.Tick(Equipped == HAMMER && Fire, Guard, Aim);
	if(SwingNow) SinceSwing = 0;
	// Cancel pending contact on defense or switching away, without refunding time.
	if(Equipped != HAMMER || Guard.Active()) SinceSwing = 1000;
	if(!Practice || !PartnerHP) return;

	Partner.m_Input.m_TargetX = Practice == BACK ? 1 : -1;
	PartnerGuard.Update(Practice == FRONT || Practice == BACK,
		vec2(Practice == BACK ? 1 : -1, 0));
	Partner.Tick(true);
	Partner.AddDragVelocity();
	Partner.ResetDragVelocity();
	Hammer::CHit Hit;
	bool Incoming = false;
	if(SinceSwing == Hammer::ContactTick)
		Hit = Hammer::Strike(Player, Partner, PartnerGuard, Swing.m_Aim, Collision);
	ReturnSwing.Tick(Practice == RETURN && Tick % 100 == 50 - Hammer::ContactTick, PartnerGuard, vec2(-1, 0));
	if(ReturnSwing.m_Left == Hammer::Interval - Hammer::ContactTick && !Hit.m_Hit)
	{
		Incoming = true;
		Hit = Hammer::Strike(Partner, Player, Guard, ReturnSwing.m_Aim, Collision);
	}
	if(Hit.m_Hit)
	{
		ContactStart = Incoming ? Player.m_Pos.x : Partner.m_Pos.x;
		Contact = Hit;
		Received = Incoming;
		SinceContact = 0;
		if(Incoming && Hit.m_Blocked) Report(3, Hit.m_Point);
	}
	Partner.Move();
	Partner.Quantize();
	if(Partner.m_Death || Partner.m_Pos.y > H * 32 || Partner.m_Pos.x < 0 || Partner.m_Pos.x >= W * 32)
		PartnerHP = 0;
}

void Snapshot(CVoltPose Pose)
{
	SupplySnapshot();
	if(Guard.Active() || (Equipped == BLASTER && Tick - LastShot < 7) || (Equipped == BUBBLE && SinceLaunch < 9))
	{
		Pose.m_Face = CVoltPose::FOCUS;
		Pose.m_Gum = 0;
	}
	if(SinceSwing < 15 && !Guard.Active())
	{
		Pose.m_Face = SinceSwing < 3 ? CVoltPose::FOCUS : CVoltPose::ATTACK;
		Pose.m_Gum = 0;
	}
	if(Received && SinceContact < 20) Pose.m_Face = CVoltPose::PANIC;
	const float Load[] = {float(Cannon.m_Ammo), Bubble::Capacity, float(Cannon.m_Wait), float(Cannon.m_Empty),
		float(SinceLaunch), Bubble::Muzzle, Bubble::Radius, Bubble::IntervalMs, Bubble::Fuse,
		Bubble::BlastRadius, Bubble::Warning, Bubble::Slots};
	static_assert(sizeof(Load) == sizeof(Chamber), "Launcher snapshot");
	memcpy(Chamber, Load, sizeof(Load));
	Magazine[0] = Gun.m_Ammo;
	Magazine[1] = Blaster::Capacity;
	Magazine[2] = Gun.m_Wait;
	Magazine[3] = Gun.m_Empty;
	Magazine[4] = PartnerHP;
	Magazine[5] = Blaster::Muzzle;
	Magazine[6] = Blaster::Radius;
	Magazine[7] = Blaster::IntervalMs;
	const float Combat[] = {
		float(Equipped), float(Practice), float(Swing.m_Left), float(Hammer::Interval),
		float(SinceSwing), Swing.m_Aim.x, Swing.m_Aim.y, float(SinceContact),
		Contact.m_Point.x, Contact.m_Point.y, float(Contact.m_Blocked), float(Received),
		Partner.m_Pos.x, Partner.m_Pos.y, Partner.m_Vel.x, Partner.m_Vel.y,
		float(PartnerGuard.Active()), PartnerGuard.m_Aim.x, PartnerGuard.m_Aim.y,
		float(PartnerGuard.m_Remaining), float(ReturnSwing.m_Left), Hammer::Reach,
		Contact.m_Impulse.x, Contact.m_Impulse.y, float(PartnerGuard.m_Phase),
		Contact.m_Local.x, Contact.m_Local.y,
		Contact.m_Hit ? fabsf((Received ? Player.m_Pos.x : Partner.m_Pos.x) - ContactStart) : 0
	};
	static_assert(sizeof(Combat) == sizeof(Mallet), "Hammer state");
	memcpy(Mallet, Combat, sizeof(Combat));
	Defense[20] = float(Guard.m_Phase);
	Defense[21] = float(Guard.m_Remaining);
	Defense[22] = Shield::Ticks(Shield::ActiveMs);
	Defense[23] = Shield::Ticks(Shield::CooldownMs);
	Defense[18] = Guard.m_Aim.x;
	Defense[19] = Guard.m_Aim.y;
	Defense[8] = float(Drill);
	Defense[9] = Launcher.m_Pos.x;
	Defense[10] = Launcher.m_Pos.y;
	Defense[11] = float(Launcher.m_HookState);
	Defense[12] = Launcher.m_HookPos.x;
	Defense[13] = Launcher.m_HookPos.y;
	const float Values[] = {
		Player.m_Pos.x, Player.m_Pos.y, Player.m_Vel.x, Player.m_Vel.y,
		Player.m_HookPos.x, Player.m_HookPos.y, float(Player.m_HookState),
		float(Player.m_TriggeredEvents), float(Player.m_Jumped), float(Grounded()),
		float(Pose.m_Face), Pose.m_Stretch, Pose.m_Tilt, Pose.m_Shear, Pose.m_Follow,
		Pose.m_Boot, Pose.m_Slide, Pose.m_Blink, Pose.m_Brow, Pose.m_Jaw, Pose.m_Gum,
		Pose.m_Kick, Pose.m_Recoil, Pose.m_Dust, Pose.m_Trail, Pose.m_Ring, Pose.m_Stars,
		float(Tick-LastShot), float(Tick),
		maximum(0.0f, Line.m_Length - Line.Used(Player)),
		float(Guard.Active()), float(Guard.m_AttackLock), Line.m_Length, Line.m_Tension
	};
	static_assert(sizeof(Values) <= sizeof(State), "State buffer");
	memcpy(State, Values, sizeof(Values));
}
}

// Stable packed views over WebAssembly memory. See README.md for the field order.
API(supplies) float *supplies() { return Supplies; }
API(center) void center(int Enabled) { Central = Enabled != 0; }
API(launcher) float *launcher() { return Chamber; }
API(bubbles) float *bubbles() { return Bubbles[0]; }
API(blaster) float *blaster() { return Magazine; }
API(trainingRefill) void trainingRefill()
{
	if(!HP || (!Practice && !Drill)) return;
	if(Equipped == BUBBLE)
	{
		Cannon.Supply(Bubble::Capacity);
		Chamber[0] = Cannon.m_Ammo;
		return;
	}
	Gun.Supply(Blaster::Capacity);
	Magazine[0] = Gun.m_Ammo;
}
API(hammer) float *hammer() { return Mallet; }
API(equip) void equip(int Id) { Equipped = Id == BUBBLE ? BUBBLE : Id ? HAMMER : BLASTER; }
API(indices) unsigned char *indices() { return Map.m_aIndices; }
API(ropeClear) int ropeClear(float X, float Y, float U, float V)
{
	return Rope::ClearRay(Collision,vec2(X,Y),vec2(U,V));
}

// Read-only geometry for snapshots and interpolated frames. Rendering never
// mutates the simulated stack, even on monitors rendering several frames/tick.
API(ropePath) float *ropePath(float X, float Y)
{
	static float Path[2 + 2*(Rope::MaxCorners+1)];
	Path[0] = Path[1] = 0;
	if(!Line.m_Length) return Path;
	Rope::CPath Frame = Line;
	if(!Frame.Route(Collision,Player.m_Pos,vec2(X,Y))) return Path;
	Path[0] = Frame.m_Count+1;
	Path[1] = Frame.Fixed();
	for(int I=0; I<=Frame.m_Count; ++I)
	{
		Path[2+2*I] = Frame.m_Point[I].x;
		Path[3+2*I] = Frame.m_Point[I].y;
	}
	return Path;
}

API(state) float *state() { return State; }
API(shots) float *shots() { return Shots[0]; }

API(defense) float *defense() { return Defense; }
API(drill) void drill(int Enabled)
{
	if(Drill && !Enabled) Player.ResetDragVelocity();
	Drill = Enabled != 0;
	ClearDrill();
}

API(pendulum) void pendulum(int Enabled)
{
	Pendulum = Enabled != 0;
	Line.Clear();
}

API(reset) void reset()
{
	Player.Reset();
	// Practice resets and respawns never refund a use or clear its timers.
	Guard.Lower();
	ClearDrill();
	Line.Clear();
	Player.m_Input = {};
	Player.m_Pos = Practice ? vec2(LaneX, LaneY) : StartPosition();
	ResetPartner();
	SinceContact = SinceSwing = 1000;
	Contact = {};
	Received = false;
	Motion = CVoltMotion();
	Tick = 0;
	LastShot = -500;
	Gun.m_Empty = Cannon.m_Empty = false;
	SinceLaunch = 1000;
	for(auto &Bomb : Bombs) Bomb = {};
	memset(Bubbles, 0, sizeof(Bubbles));
	for(auto &Bolt : Bolts) Bolt.m_Age = 0;
	memset(Shots, 0, sizeof(Shots));
	Snapshot(CVoltPose());
}

API(practice) void practice(int Mode)
{
	Practice = clamp(Mode, int(NONE), int(RETURN));
	if(Practice)
	{
		drill(0);
		Equipped = HAMMER;
	}
	reset();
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
	Launcher.Init(&DrillWorld, &Collision);
	Partner.Init(&SparWorld, &Collision);
	SparWorld.m_apCharacters[0] = &Partner;
	reset();
	return 1;
}

#include "ctf_api.h"

API(step) int step(int Move, int Jump, int Hook, int X, int Y, int Fire, int Defend, int Reel, int ShotX, int ShotY)
{
	if(!X && !Y) Y = -1;
	auto &Input = Player.m_Input;
	Input.m_Direction = clamp(Move, -1, 1);
	Input.m_Jump = Jump;
	Input.m_TargetX = X;
	Input.m_TargetY = Y;
	vec2 Aim = normalize(vec2(X,Y));
	const vec2 Before = Player.m_Vel;
	const vec2 Previous = Player.m_Pos;
	Tick++;
	if(Ctf::Active)
	{
		Ctf::Previous=Previous;
		if(Ctf::Carry) Defend=Fire=0;
	}
	else for(auto &Resource : Resources) Resource.Advance();
	if(PartnerRespawn && !--PartnerRespawn) ResetPartner();
	if(Respawn)
	{
		Guard.Update(false, Aim);
		Player.m_TriggeredEvents = 0;
		memset(Shots, 0, sizeof(Shots));
		memset(Bubbles, 0, sizeof(Bubbles));
		Gun.Tick(false, false);
		Cannon.Tick(false, false);
		SinceLaunch++;
		SinceContact++;
		if(!--Respawn)
		{
			HP = Economy::MaxHP;
			Gun.Supply(Blaster::Capacity);
			Cannon.Supply(Bubble::Capacity);
			reset();
			return 1;
		}
		Snapshot(CVoltPose());
		return 0;
	}
	const bool WasRaised = Guard.Active();
	Guard.Update(Defend != 0, Aim);
	Input.m_Hook = Hook && !Guard.Active();
	const auto Range = World.m_Tuning.m_HookLength;
	const auto Drag = World.m_Tuning.m_HookDragAccel;
	const auto AirSpeed = World.m_Tuning.m_AirControlSpeed;
	const auto AirAccel = World.m_Tuning.m_AirControlAccel;
	const auto Friction = World.m_Tuning.m_AirFriction;
	if(Pendulum && Input.m_Hook && Line.Taut(Player))
	{
		World.m_Tuning.m_AirFriction = 1.0f;
		World.m_Tuning.m_AirControlSpeed = Rope::AirSpeed;
		World.m_Tuning.m_AirControlAccel = Rope::AirAcceleration;
	}
	if(Pendulum)
	{
		World.m_Tuning.m_HookLength = Rope::Maximum;
		World.m_Tuning.m_HookDragAccel = 0;
	}
	// Restrict only the motor. SaturatedAdd leaves excess speed untouched.
	const auto Normal = World.m_Tuning.m_GroundControlSpeed;
	if(Ctf::Carry)
	{
		const float Limit = float(Normal)*Ctf::Motor;
		World.m_Tuning.m_GroundControlSpeed = Limit;
		// Ease an ordinary run down to the carrier cap. Never clip a launch.
		if(!Jump && Grounded() && Move*Before.x > Limit && fabsf(Before.x)<=float(Normal))
			Player.m_Vel.x = sign(Before.x)*maximum(Limit,fabsf(Before.x)-Shield::EasePerTick);
		if(!Line.m_Length) World.m_Tuning.m_AirControlSpeed=float(AirSpeed)*Ctf::Motor;
	}
	if(Guard.Active())
	{
		const float Limit = float(Normal) * (1 - Shield::GroundPenalty);
		World.m_Tuning.m_GroundControlSpeed = Limit;
		const float Speed = fabsf(Before.x);
		if(WasRaised && (!Jump || (Player.m_Jumped & 1)) && Grounded() && Input.m_Direction * Before.x > 0 &&
			Speed > Limit && Speed <= float(Normal))
			Player.m_Vel.x = sign(Before.x) * maximum(Limit, Speed - Shield::EasePerTick);
	}
	const bool Launch = Pendulum && Input.m_Hook && Player.m_HookState == HOOK_IDLE;
	const bool Flying = Player.m_HookState == HOOK_FLYING;
	if(Ctf::Active)
	{
		Ctf::Casting=Input.m_Hook && (Launch || Flying);
		Ctf::From=Launch ? Previous : Player.m_HookPos;
	}
	Player.Tick(true);
	World.m_Tuning.m_HookLength = Range;
	World.m_Tuning.m_AirFriction = Friction;
	World.m_Tuning.m_AirControlSpeed = AirSpeed;
	World.m_Tuning.m_AirControlAccel = AirAccel;
	World.m_Tuning.m_GroundControlSpeed = Normal;
	World.m_Tuning.m_HookDragAccel = Drag;
	if(Pendulum)
	{
		// The normal flight ray begins 1.5 body widths away. Check this
		// initial gap as well so a nearby wall cannot be skipped.
		// On the final clipped flight step the core may enter retraction
		// before reporting the surface it actually reached within range.
		if(Launch || (Flying && Player.m_HookState == HOOK_RETRACT_START))
		{
			const vec2 From = Launch ? Previous : Player.m_HookPos;
			const vec2 To = Launch ? Previous + Aim * (Player.PHYS_SIZE * 1.5f) :
				Previous + normalize(From + Player.m_HookDir * World.m_Tuning.m_HookFireSpeed - Previous) * Rope::Maximum;
			vec2 Hit;
			const int Surface = Collision.IntersectLine(From, To, &Hit, nullptr);
			if(Surface)
			{
				const bool Reject = Surface & CCollision::COLFLAG_NOHOOK;
				Player.m_HookPos = Hit;
				Player.m_HookState = Reject ? HOOK_RETRACT_START : HOOK_GRABBED;
				Player.m_TriggeredEvents &= ~(COREEVENTFLAG_HOOK_HIT_NOHOOK | COREEVENTFLAG_HOOK_ATTACH_GROUND);
				Player.m_TriggeredEvents |= Reject ? COREEVENTFLAG_HOOK_HIT_NOHOOK : COREEVENTFLAG_HOOK_ATTACH_GROUND;
			}
		}
		Line.Prepare(Player, Collision, Reel);
	}
	Player.AddDragVelocity();
	Player.ResetDragVelocity();
	const vec2 PreviousPartner = Partner.m_Pos;
	AdvanceHammer(Aim, Fire != 0);
	Player.Move();
	if(Pendulum)
	{
		Line.Solve(Player, Collision, Previous);
		// The outer air tiles on Outpost do not form a wall. Keep the
		// existing box on the map even after a high-speed release.
		const float Half = Player.PHYS_SIZE / 2;
		const vec2 Bounded(clamp(Player.m_Pos.x, Half, W * 32 - Half - 1),
			clamp(Player.m_Pos.y, Half, H * 32 - Half - 1));
		if(Bounded.x != Player.m_Pos.x) Player.m_Vel.x = 0;
		if(Bounded.y != Player.m_Pos.y) Player.m_Vel.y = 0;
		Player.m_Pos = Bounded;
	}
	const vec2 BeforeGrid = Player.m_Pos;
	Player.Quantize();
	// Rounding can cross a tangent by a fraction of a pixel.
	if(Pendulum && Line.m_Length)
	{
		Rope::CPath Rounded = Line;
		if(Rounded.Route(Collision,BeforeGrid,Player.m_Pos))
			static_cast<Rope::CPath &>(Line) = Rounded;
	}
	const vec2 Pos = Player.m_Pos;
	if(Player.m_Death || Pos.y > H*32+128 || Pos.x < -128 || Pos.x > W*32+128)
	{
		HP = 0;
		Respawn = Shield::Ticks(Economy::RespawnMs);
		Guard.Lower();
		Snapshot(CVoltPose());
		return 0;
	}

	const vec2 ShotAim = ShotX || ShotY ? normalize(vec2(ShotX, ShotY)) : Aim;
	if(Gun.Tick(Fire != 0, Equipped == BLASTER && Guard.CanAttack()))
		Shoot(ShotAim, Previous, false);
	if(Ctf::Active) LaunchBubble(Fire!=0,ShotAim,Previous);
	else
	{
		AdvanceShots(Previous, PreviousPartner);
		AdvanceBubbles(Fire != 0, ShotAim, Previous, PreviousPartner);
	}
	if(!PartnerHP && Practice && !PartnerRespawn)
		PartnerRespawn = Shield::Ticks(Economy::RespawnMs);
	if(!HP)
	{
		Respawn = Shield::Ticks(Economy::RespawnMs);
		Guard.Lower();
		ClearDrill();
	}
	else AdvanceDrill(Previous);
	if(!Ctf::Active) Collect(Previous, PreviousPartner);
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
	In.m_Weapon = Equipped == HAMMER ? CVoltInput::HAMMER :
		Equipped == BUBBLE ? CVoltInput::GRENADE : CVoltInput::RIFLE;
	In.m_SinceAttack = (Equipped == HAMMER ? SinceSwing : Equipped == BUBBLE ? SinceLaunch : Tick - LastShot) / 50.0f;
	In.m_Blast = Received && SinceContact == 0;
	In.m_PushX = In.m_Blast ? Contact.m_Impulse.x : 0;
	In.m_Landing = Before.y;
	if(fabsf(Before.x)>8 && fabsf(In.m_X)<1 && Collision.CheckPoint(Pos.x+sign(Before.x)*16,Pos.y))
		In.m_Wall = Before.x;
	if(Before.y < -8 && In.m_Y >= 0 && Collision.CheckPoint(Pos.x,Pos.y-16))
		In.m_Ceiling = -Before.y;
	Ctf::Pose=Motion.Update(In, Tick/50.0f, false);
	Snapshot(Ctf::Pose);
	return 0;
}
