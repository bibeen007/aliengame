#include <stdio.h>

extern "C" unsigned char *indices();
extern "C" int init(int);
extern "C" void reset();
extern "C" int step(int, int, int, int, int, int, int);
extern "C" float *state();

int main()
{
	FILE *f = fopen("dist/collision.bin", "rb");
	if(!f || fread(indices(), 1, 32400, f) != 32400 || !init(32400))
		return 1;
	fclose(f);
	int Move, Jump, Hook, X, Y, Fire;
	while(scanf("%d %d %d %d %d %d", &Move, &Jump, &Hook, &X, &Y, &Fire) == 6)
	{
		if(Move == 2)
			reset();
		else
			step(Move, Jump, Hook, X, Y, Fire, 0);
		if(fwrite(state(), sizeof(float), 10, stdout) != 10)
			return 1;
	}
}
