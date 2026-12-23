/* (c) Magnus Auvinen. See licence.txt in the root of the distribution for more information. */
/* If you are missing that file, acquire a complete release at teeworlds.com.                */
#ifndef GAME_CLIENT_COMPONENTS_PLAYERS_H
#define GAME_CLIENT_COMPONENTS_PLAYERS_H
#include <game/client/component.h>
#include <game/client/volt.h>

class CPlayers : public CComponent
{
	CVoltMotion m_aMotion[MAX_CLIENTS];
	struct CHit
	{
		int m_Amount = 0;
		float m_PushX = 0;
		bool m_Blast = false;
	};
	CHit m_aHit[MAX_CLIENTS];

	void RenderPlayer(
		const CNetObj_Character *pPrevChar,
		const CNetObj_Character *pPlayerChar,
		const CNetObj_PlayerInfo *pPlayerInfo,
		const CTeeRenderInfo *pRenderInfo,
		int ClientID
	);
	void RenderHook(
		const CNetObj_Character *pPrevChar,
		const CNetObj_Character *pPlayerChar,
		const CTeeRenderInfo *pRenderInfo,
		int ClientID
	) const;

public:
	virtual void OnReset();
	virtual void OnRender();
	void OnDamage(int ClientID, int Amount, float SourceAngle, bool Blast);
};

#endif
