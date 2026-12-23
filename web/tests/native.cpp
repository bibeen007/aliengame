#include <stdio.h>

extern "C" unsigned char *indices();
extern "C" int init(int);
extern "C" void reset();
extern "C" int step(int, int, int, int, int, int, int, int, int = 0, int = 0);
extern "C" float *state();
extern "C" void practice(int);
extern "C" float *hammer();
extern "C" void equip(int);
extern "C" float *blaster();
extern "C" float *launcher();
extern "C" float *bubbles();

int main(int argc, char **argv)
{
	FILE *f = fopen("dist/collision.bin", "rb");
	if(!f || fread(indices(), 1, 32400, f) != 32400 || !init(32400))
		return 1;
	fclose(f);
	if(argc > 1 && argv[1][0] == 'b')
	{
		practice(1);
		equip(2);
		for(int i = 0; i < 250; ++i)
		{
			step(0, 0, 0, i ? 0 : 42, 7, i == 0 || i == 50 || i == 100, 0, 0);
			const size_t Count = 12 * size_t(launcher()[11]);
			if(fwrite(launcher(), sizeof(float), 12, stdout) != 12 ||
				fwrite(bubbles(), sizeof(float), Count, stdout) != Count ||
				fwrite(state(), sizeof(float), 4, stdout) != 4 ||
				fwrite(blaster() + 4, sizeof(float), 1, stdout) != 1) return 1;
		}
		return 0;
	}
	if(argc > 1)
	{
		for(int Mode = 1; Mode <= 5; Mode++)
		{
			practice(Mode);
			for(int i = 0; i < 200; i++)
			{
				step(0, 0, 0, 1000, 0, Mode != 5, Mode == 5, 0);
				if(fwrite(hammer(), sizeof(float), 28, stdout) != 28) return 1;
			}
		}
		return 0;
	}
	int Move, Jump, Hook, X, Y, Fire, Reel;
	while(scanf("%d %d %d %d %d %d %d", &Move, &Jump, &Hook, &X, &Y, &Fire, &Reel) == 7)
	{
		if(Move == 2)
			reset();
		else
			step(Move, Jump, Hook, X, Y, Fire, 0, Reel);
		if(fwrite(state(), sizeof(float), 34, stdout) != 34)
			return 1;
	}
}
