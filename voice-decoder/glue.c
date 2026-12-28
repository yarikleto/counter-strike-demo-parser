#include "celt.h"

/* How CS:GO sends voice: 64 bytes for every 512 samples at 22,050 Hz. */
#define RATE 22050
#define FRAME 512
#define PACKET 64

static unsigned char in[PACKET];
static float out[FRAME];
static CELTMode *mode;

unsigned char *input(void) { return in; }
float *output(void) { return out; }

CELTDecoder *create(void) {
  int error;
  if (!mode) mode = celt_mode_create(RATE, FRAME, &error);
  return mode ? celt_decoder_create_custom(mode, 1, &error) : 0;
}

void destroy(CELTDecoder *decoder) { celt_decoder_destroy(decoder); }

int decode(CELTDecoder *decoder) { return celt_decode_float(decoder, in, PACKET, out, FRAME); }
