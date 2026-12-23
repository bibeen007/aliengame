#include "../shield.h"
#include <initializer_list>
#include <cassert>

using namespace Shield;

int main()
{
	CGuard Front;
	Front.Update(1, true, vec2(1, 0));
	// A high shot misses the guard's body, but intersects its rim first.
	// If the guard lowers the shield, the teammate behind it takes the contact.
	for(int Reverse = 0; Reverse < 2; ++Reverse)
		for(int Raised = 0; Raised < 2; ++Raised)
		{
			CContact Hit;
			const vec2 A(120, 34.25f), B(-200, 34.25f);
			const vec2 Mate(-90, 34.25f);
			auto Ally = [&] { Hit.Consider(1, CGuard(), A-Mate, B-Mate, 34, EAttack::PROJECTILE); };
			if(Reverse) Ally();
			Hit.Consider(0, Raised ? Front : CGuard(), A, B, 34, EAttack::PROJECTILE);
			if(!Reverse) Ally();
			assert(Hit.m_Target == (Raised ? 0 : 1));
			assert(Hit.m_Response == (Raised ? EResponse::ABSORB : EResponse::PASS));
		}

	for(int Deg = -180; Deg <= 180; Deg++)
	{
		const float A = Deg * 3.14159265f / 180;
		const vec2 From = vec2(cosf(A), sinf(A)) * 100;
		for(auto Attack : {EAttack::PROJECTILE, EAttack::HOOK})
		{
			CContact Hit;
			Hit.Consider(0, Front, From, -From, 30, Attack);
			assert((Hit.m_Response != EResponse::PASS) == (abs(Deg) <= 60));
		}
	}

	CContact Area, Wall, Outgoing;
	Area.Consider(0, Front, vec2(-60,0), vec2(0,0), 34, EAttack::AREA);
	assert(Area.m_Response == EResponse::PASS && Area.m_Target == -1);
	Wall.m_Time = 0.25f;
	Wall.Consider(0, Front, vec2(100,0), vec2(0,0), 34, EAttack::PROJECTILE);
	assert(Wall.m_Target == -1);
	Outgoing.Consider(0, Front, vec2(35,0), vec2(75,0), 34, EAttack::PROJECTILE);
	assert(Outgoing.m_Target == -1);
}
