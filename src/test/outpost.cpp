#include <gtest/gtest.h>
#include <memory>

#include <engine/storage.h>
#include <game/collision.h>
#include <game/gamecore.h>
#include <game/layers.h>

TEST(Outpost, GeometryAndHookSurfaces)
{
	std::unique_ptr<IStorage> Storage(CreateTestStorage());
	std::unique_ptr<IEngineMap> Original(CreateEngineMap());
	std::unique_ptr<IEngineMap> Outpost(CreateEngineMap());
	ASSERT_TRUE(Original->Load("data/maps/ctf5.map", Storage.get()));
	ASSERT_TRUE(Outpost->Load("data/maps/alien_outpost.map", Storage.get()));

	CLayers Reference, Layers;
	Reference.Init(0, Original.get());
	Layers.Init(0, Outpost.get());
	ASSERT_TRUE(Reference.GameLayer() && Layers.GameLayer());
	const int Width = Reference.GameLayer()->m_Width;
	const int Height = Reference.GameLayer()->m_Height;
	ASSERT_EQ(Width, Layers.GameLayer()->m_Width);
	ASSERT_EQ(Height, Layers.GameLayer()->m_Height);
	const void *pSource = Original->GetData(Reference.GameLayer()->m_Data);
	const void *pCopy = Outpost->GetData(Layers.GameLayer()->m_Data);
	ASSERT_EQ(0, mem_comp(pSource, pCopy, Width * Height * sizeof(CTile)));

	// The first tile layer in the game group contains the visible metal edges.
	const CMapItemLayer *pLayer = Layers.GetLayer(Layers.GameGroup()->m_StartLayer);
	ASSERT_EQ(LAYERTYPE_TILES, pLayer->m_Type);
	const CMapItemLayerTilemap *pHull = reinterpret_cast<const CMapItemLayerTilemap *>(pLayer);
	ASSERT_EQ(Width, pHull->m_Width);
	ASSERT_EQ(Height, pHull->m_Height);
	const CTile *pTiles = static_cast<const CTile *>(Outpost->GetData(pHull->m_Data));

	CCollision Collision;
	Collision.Init(&Layers);
	CWorldCore World;
	int NumAttached = 0, NumRejected = 0;
	const int aDx[] = {0, 1, 0, -1};
	const int aDy[] = {-1, 0, 1, 0};
	for(int y = 0; y < Height; ++y)
	{
		for(int x = 0; x < Width; ++x)
		{
			const int Flags = Collision.GetCollisionAt(x*32+16, y*32+16);
			const int Tile = pTiles[y*Width+x].m_Index;
			if(!(Flags & CCollision::COLFLAG_SOLID))
			{
				ASSERT_EQ(Flags & CCollision::COLFLAG_DEATH ? 64 : 0, Tile);
				continue;
			}
			const bool NoHook = (Flags & CCollision::COLFLAG_NOHOOK) != 0;
			for(int d = 0; d < 4; ++d)
			{
				const int dx = aDx[d], dy = aDy[d];
				const vec2 Center(x*32+16, y*32+16);
				const vec2 Step(dx*32, dy*32);
				if(Collision.CheckPoint(Center+Step))
					continue;
				ASSERT_EQ(NoHook ? 2 : 1, Tile/16);
				ASSERT_NE(0, Tile & (1<<d));
				// Launch from two cells away so the hook tip starts outside the wall.
				const vec2 From = Center + Step*2.0f;
				if(Collision.CheckPoint(From))
					continue;
				CCharacterCore Character = {};
				Character.Init(&World, &Collision);
				Character.Reset();
				Character.m_Pos = From;
				Character.m_Input.m_Hook = 1;
				Character.m_Input.m_TargetX = -dx;
				Character.m_Input.m_TargetY = -dy;
				Character.Tick(true);
				ASSERT_EQ(NoHook ? HOOK_RETRACT_START : HOOK_GRABBED, Character.m_HookState) << x << "," << y;
				if(NoHook)
					++NumRejected;
				else
					++NumAttached;
			}
		}
	}
	EXPECT_GT(NumAttached, 0);
	EXPECT_GT(NumRejected, 0);
	RecordProperty("attached", NumAttached);
	RecordProperty("rejected", NumRejected);
	Outpost->Unload();
	Original->Unload();
}
