/* (c) Magnus Auvinen. See licence.txt in the root of the distribution for more information. */
/* If you are missing that file, acquire a complete release at teeworlds.com.                */
#include <engine/graphics.h>
#include <engine/keys.h>
#include <engine/textrender.h>

#include <engine/shared/config.h>

#include <game/version.h>
#include <game/client/render.h>
#include <game/client/ui.h>

#include <generated/client_data.h>

#include "menus.h"

void CMenus::RenderStartMenu(CUIRect Screen)
{
	enum { HOME, PLAY, PRACTICE };
	static int s_Page = HOME;
	static int s_Selected = 0;
	static CButtonContainer s_aButtons[3][6];
	static float s_aFocus[3][6] = {};
	static vec2 s_LastMouse(-1, -1);
	const char *apHome[] = {Localize("Play"), Localize("Training"), Localize("Character"), Localize("Map editor"), Localize("Settings", "Navigation"), Localize("Quit")};
	const char *apPlay[] = {Localize("Custom games"), Localize("Local network"), Localize("Demos"), Localize("Back")};
	const char *apPractice[] = {Localize("Join local server"), Localize("Controls"), Localize("Back")};
	const char **ppLabels = s_Page == HOME ? apHome : s_Page == PLAY ? apPlay : apPractice;
	const int Count = s_Page == HOME ? 6 : s_Page == PLAY ? 4 : 3;
	const float Left = Screen.w * 0.085f;
	const float Width = minimum(242.0f, Screen.w * 0.34f);
	const vec4 Cyan(0.19f, 0.96f, 0.89f, 1);
	const vec4 Ink(0.025f, 0.055f, 0.11f, 1);
	CUIRect Title = {Left, 87, 380, 68};
	UI()->DoLabel(&Title, GAME_DISPLAY_NAME, 56, TEXTALIGN_ML);
	CUIRect Line = {Left+2, 159, 39, 3};
	Line.Draw(Cyan, 1);
	CUIRect Version = {Left+52, 149, 216, 22};
	TextRender()->TextColor(Cyan);
	UI()->DoLabel(&Version, GAME_RELEASE_VERSION, 13, TEXTALIGN_ML);
	TextRender()->TextColor(CUI::ms_DefaultTextColor);

	RenderHomeCharacter(vec2(Screen.w*0.69f, 401));
	if(UI()->ConsumeHotkey(CUI::HOTKEY_UP))
		s_Selected = (s_Selected + Count - 1) % Count;
	if(UI()->ConsumeHotkey(CUI::HOTKEY_DOWN) || UI()->ConsumeHotkey(CUI::HOTKEY_TAB))
		s_Selected = (s_Selected + 1) % Count;
	const vec2 Mouse(UI()->MouseX(), UI()->MouseY());
	int Action = -1;
	for(int i = 0; i < Count; ++i)
	{
		CUIRect Row = {Left, 206.0f + i*49, Width, 43};
		if(Mouse != s_LastMouse && UI()->MouseHovered(&Row))
			s_Selected = i;
		float &Fade = s_aFocus[s_Page][i];
		const float Step = clamp(Client()->RenderFrameTime() / 0.12f, 0.0f, 1.0f);
		Fade = clamp(Fade + (i == s_Selected ? Step : -Step), 0.0f, 1.0f);
		Row.Draw(mix(vec4(0.045f,0.091f,0.17f,0.91f), Cyan, Fade), 6);
		TextRender()->TextColor(mix(vec4(0.9f,0.96f,1,1), Ink, Fade));
		TextRender()->TextSecondaryColor(0,0,0,0);
		CUIRect Label = Row;
		Label.VMargin(16, &Label);
		const float TextWidth = maximum(1.0f, TextRender()->TextWidth(18, ppLabels[i], -1));
		const float FontSize = minimum(18.0f, 18.0f*(Label.w-16)/TextWidth);
		UI()->DoLabel(&Label, ppLabels[i], FontSize, TEXTALIGN_ML, Label.w-16, false);
		if(i == s_Selected)
			UI()->DoLabel(&Label, "›", 24, TEXTALIGN_MR);
		TextRender()->TextColor(CUI::ms_DefaultTextColor);
		TextRender()->TextSecondaryColor(CUI::ms_DefaultTextOutlineColor);
		if(UI()->DoButtonLogic(&s_aButtons[s_Page][i], &Row))
			Action = i;
	}
	s_LastMouse = Mouse;
	CUIRect Hint = {Left, 415, Width+48, 90};
	if(s_Page == PLAY)
		UI()->DoLabel(&Hint, Localize("Coming later: CTF 3v3, TDM 3v3, Duel 1v1"), 14, TEXTALIGN_TL, Hint.w, true);
	if(s_Page == PRACTICE)
		UI()->DoLabel(&Hint, Localize("Start a local server on 127.0.0.1:8303 first. On Windows, use Training.bat in the game folder."), 14, TEXTALIGN_TL, Hint.w, true);

	if(UI()->ConsumeHotkey(CUI::HOTKEY_ENTER))
		Action = s_Selected;
	if(UI()->ConsumeHotkey(CUI::HOTKEY_ESCAPE))
		Action = Count-1;
	if(s_Page == HOME)
	{
		if(CheckHotKey(KEY_P)) Action = 0;
		if(CheckHotKey(KEY_C)) Action = 2;
		if(CheckHotKey(KEY_D))
		{
			s_Page = PLAY;
			Action = 2;
		}
		if(CheckHotKey(KEY_E)) Action = 3;
		if(CheckHotKey(KEY_S)) Action = 4;
		if(CheckHotKey(KEY_Q)) Action = 5;
	}
	if(Action < 0)
		return;
	const int Page = s_Page;
	s_Page = HOME;
	s_Selected = 0;
	if(Page == HOME)
	{
		switch(Action)
		{
		case 0: s_Page = PLAY; break;
		case 1: s_Page = PRACTICE; break;
		case 2: Config()->m_UiSettingsPage = SETTINGS_PLAYER; SetMenuPage(PAGE_SETTINGS); break;
		case 3: Config()->m_ClEditor = 1; Input()->MouseModeRelative(); break;
		case 4: Config()->m_UiSettingsPage = SETTINGS_GENERAL; SetMenuPage(PAGE_SETTINGS); break;
		case 5: m_Popup = POPUP_QUIT; break;
		}
	}
	else if(Page == PLAY)
	{
		if(Action < 2)
			SetMenuPage(Action == 0 ? PAGE_INTERNET : PAGE_LAN);
		else if(Action == 2)
		{
			SetMenuPage(PAGE_DEMOS);
			DemolistPopulate();
			DemolistOnUpdate(false);
		}
	}
	else if(Action == 0)
		Client()->Connect("127.0.0.1:8303");
	else if(Action == 1)
	{
		Config()->m_UiSettingsPage = SETTINGS_CONTROLS;
		SetMenuPage(PAGE_SETTINGS);
	}
}
