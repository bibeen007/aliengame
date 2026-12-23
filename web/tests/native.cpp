#include <stdio.h>

extern "C" unsigned char *indices();
extern "C" int init(int);
extern "C" void reset();
extern "C" int step(int, int, int, int, int, int, int, int, int = 0, int = 0);
extern "C" float *state();
extern "C" void practice(int);
extern "C" float *hammer();

int main(int argc, char **)
{
	FILE *f = fopen("dist/collision.bin", "rb");
	if(!f || fread(indices(), 1, 32400, f) != 32400 || !init(32400))
		return 1;
	fclose(f);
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
