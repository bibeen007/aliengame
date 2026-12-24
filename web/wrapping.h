#ifndef WEB_WRAPPING_H
#define WEB_WRAPPING_H
#include <game/gamecore.h>

namespace Rope
{
// CheckPoint rounds to the nearest pixel. The plane separating two tiles
// therefore lies at 32*n - .5. Edges are legal tangents, interiors are not.
constexpr int MaxCorners = 16;
inline int Cell(float X) { return int(floorf((X + .5f) / 32)); }
inline float Edge(int I) { return I * 32.f - .5f; }
inline float Turn(vec2 A, vec2 B) { return A.x * B.y - A.y * B.x; }

inline bool Solid(const CCollision &Map, int X, int Y)
{
	return Map.CheckPoint(X * 32 + 16, Y * 32 + 16);
}

inline bool Clip(float A, float D, float Lo, float &Enter, float &Exit)
{
	if(D == 0) return A > Lo && A < Lo + 32;
	float T = (Lo - A) / D, U = (Lo + 32 - A) / D;
	Enter = maximum(Enter, minimum(T, U));
	Exit = minimum(Exit, maximum(T, U));
	return Enter < Exit;
}

// Continuous segment vs tile slabs. Guard against travelling down an
// internal seam between two solids when both endpoints lie on grid lines.
inline bool ClearRay(const CCollision &Map, vec2 A, vec2 B)
{
	const vec2 D = B - A;
	const int Left = Cell(minimum(A.x,B.x)), Right = Cell(maximum(A.x,B.x));
	const int Top = Cell(minimum(A.y,B.y)), Bottom = Cell(maximum(A.y,B.y));
	for(int Y = Top; Y <= Bottom; ++Y)
		for(int X = Left; X <= Right; ++X)
		{
			float Start = 0, End = 1;
			if(D.x == 0 && A.x == Edge(X))
			{
				if(!Solid(Map,X-1,Y)) continue;
			}
			else if(!Clip(A.x,D.x,Edge(X),Start,End)) continue;
			if(D.y == 0 && A.y == Edge(Y))
			{
				if(!Solid(Map,X,Y-1)) continue;
			}
			else if(!Clip(A.y,D.y,Edge(Y),Start,End)) continue;
			if(Solid(Map,X,Y)) return false;
		}
	return true;
}

struct CPath
{
	// Index zero is the surface contact. Prefix distances include all
	// fixed sections and can be restored exactly when a corner is popped.
	vec2 m_Point[MaxCorners+1] = {};
	float m_Prefix[MaxCorners+1] = {};
	int m_Winding[MaxCorners+1] = {};
	int m_Count = 0;

	vec2 Pivot() const { return m_Point[m_Count]; }
	float Fixed() const { return m_Prefix[m_Count]; }

	void Attach(const CCollision &Map, vec2 Hook, vec2 From)
	{
		m_Count = 0;
		// Keep the core's integer hook position. Trace from its exposed face
		// so even grazing rays don't intersect the anchor's own solid.
		// A rounded impact can sit just across an internal seam. Find the
		// exposed face of the neighbouring tiles, not that internal seam.
		float First = 1;
		m_Point[0] = Hook;
		for(int Y=Cell(Hook.y)-1; Y<=Cell(Hook.y)+1; ++Y)
			for(int X=Cell(Hook.x)-1; X<=Cell(Hook.x)+1; ++X)
			{
				float T = 0, End = 1;
				if(!Solid(Map,X,Y) ||
					!Clip(From.x,Hook.x-From.x,Edge(X),T,End) ||
					!Clip(From.y,Hook.y-From.y,Edge(Y),T,End) || T >= First) continue;
				First = T;
				vec2 P = mix(From,Hook,T);
				// Keep exact tangent coordinates after floating-point interpolation.
				if(fabsf(P.x-Edge(X)) < .001f) P.x = Edge(X);
				if(fabsf(P.x-Edge(X+1)) < .001f) P.x = Edge(X+1);
				if(fabsf(P.y-Edge(Y)) < .001f) P.y = Edge(Y);
				if(fabsf(P.y-Edge(Y+1)) < .001f) P.y = Edge(Y+1);
				m_Point[0] = P;
			}
	}

	bool Route(const CCollision &Map, vec2 From, vec2 To)
	{
		while(m_Count)
		{
			const vec2 Prev = m_Point[m_Count-1];
			if(Turn(Pivot()-Prev,To-Pivot()) * m_Winding[m_Count] > 0 ||
				!ClearRay(Map,Prev,To)) break;
			--m_Count;
		}
		while(!ClearRay(Map,Pivot(),To))
		{
			if(m_Count == MaxCorners) return false;
			const vec2 A = Pivot();
			const float Sweep = Turn(From-A,To-A);
			float Best = 1e9f;
			vec2 Corner(0,0);
			int Wind = 0;
			// Search convex vertices on the swept side. Prefer a vertex
			// crossed by the moving line, then the shortest visible detour.
			const int Left = Cell(minimum(A.x,minimum(From.x,To.x)));
			const int Right = Cell(maximum(A.x,maximum(From.x,To.x)))+1;
			const int Top = Cell(minimum(A.y,minimum(From.y,To.y)));
			const int Bottom = Cell(maximum(A.y,maximum(From.y,To.y)))+1;
			for(int Y=Top; Y<=Bottom; ++Y)
				for(int X=Left; X<=Right; ++X)
				{
					const vec2 P(Edge(X),Edge(Y));
					if(P == A || (m_Count && P == m_Point[m_Count-1])) continue;
					if(Solid(Map,X-1,Y-1)+Solid(Map,X,Y-1)+Solid(Map,X-1,Y)+Solid(Map,X,Y)!=1) continue;
					const float Cross = Turn(P-A,To-A);
					if(Cross == 0) continue;
					float Cost = distance(A,P)+distance(P,To);
					if(Cross*Sweep < 0 || Turn(From-A,P-A)*Sweep < 0) Cost += 1024;
					if(Cost >= Best || !ClearRay(Map,A,P)) continue;
					Best = Cost;
					Wind = Cross > 0 ? 1 : -1;
					Corner = P;
				}
			if(!Wind) return false;
			m_Prefix[m_Count+1] = Fixed()+distance(A,Corner);
			++m_Count;
			m_Point[m_Count] = Corner;
			m_Winding[m_Count] = Wind;
		}
		return true;
	}
};
}
#endif
