#define _GNU_SOURCE
#include "blake3.h"
#include "platform.h"
#include "entry.h"
#include <errno.h>
#include <fcntl.h>
#include <limits.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/mman.h>
#include <unistd.h>

/* XZ Utils liblzma stable single-call decoder ABI. */
extern int lzma_stream_buffer_decode(uint64_t *, uint32_t, const void *,
    const uint8_t *, size_t *, size_t, uint8_t *, size_t *, size_t);
extern char **environ;
static void fail(const char *reason) { fprintf(stderr, "run: %s\n", reason); exit(1); }
static void hex(char *dest,const uint8_t *bytes) {
    for(size_t i=0;i<32;i++) snprintf(dest+i*2,3,"%02x",bytes[i]);
}
static void read_engine(uint8_t *output) {
    char address[65]=ENGINE_ENTRY;
    size_t offset=0;
    uint8_t wire[262272];
    while(offset<ENGINE_SIZE){
        char name[80]; snprintf(name,sizeof(name),"blocks/%s",address);
        FILE *fp=fopen(name,"rb"); if(!fp) fail("missing engine block");
        size_t count=fread(wire,1,sizeof(wire),fp);
        if(ferror(fp) || !feof(fp) || count<8) fail("invalid engine block size");
        fclose(fp);
        blake3_hasher hash; uint8_t bytes[32]; char actual[65];
        blake3_hasher_init(&hash); blake3_hasher_update(&hash,wire,count);
        blake3_hasher_finalize(&hash,bytes,32); hex(actual,bytes);
        if(strcmp(actual,address)) fail("engine block identity mismatch");
        int more=wire[0]==0xa2;
        if((!more && wire[0]!=0xa1)||memcmp(wire+1,"\x64""data",5)) fail("invalid engine block");
        size_t pos=7, length=0;
        if(wire[6]>=0x58 && wire[6]<=0x5a){
            unsigned width=1U<<(wire[6]-0x58);
            if(pos+width>count) fail("invalid block length");
            while(width--)length=(length<<8)|wire[pos++];
        } else if(wire[6]>=0x40 && wire[6]<=0x57)length=wire[6]-0x40;
        else fail("invalid block data");
        if(!length || length>262144 || length>ENGINE_SIZE-offset || pos+length+(more?46:0)!=count)fail("invalid engine payload");
        memcpy(output+offset,wire+pos,length); offset+=length;
        if(more){
            static const unsigned char prefix[]={0x64,'n','e','x','t',0xd8,42,0x58,37,0,1,0x71,0x1e,32};
            if(memcmp(wire+pos+length,prefix,sizeof(prefix)) || offset==ENGINE_SIZE)fail("invalid engine continuation");
            hex(address,wire+count-32);
        }else if(offset!=ENGINE_SIZE)fail("truncated engine");
    }
}
int main(int argc,char **argv) {
    char location[PATH_MAX];
    ssize_t n=readlink("/proc/self/exe",location,sizeof(location)-1);
    if(n<=0 || n>=sizeof(location)-1) fail("cannot locate clone");
    location[n]=0; char *slash=strrchr(location,'/');
    if(!slash)fail("invalid executable path");
    *slash=0; if(chdir(location))fail("cannot open clone");
    uint8_t *compressed=malloc(ENGINE_SIZE); if(!compressed)fail("allocation failed");
    read_engine(compressed);
    int fd=memfd_create("containers-platform",0);
    if(fd<0 || ftruncate(fd,ENGINE_DECODED))fail("cannot allocate executable image");
    uint8_t *image=mmap(NULL,ENGINE_DECODED,PROT_READ|PROT_WRITE,MAP_SHARED,fd,0);
    if(image==MAP_FAILED)fail("cannot map executable image");
    uint64_t limit=256u<<20; size_t in=0,out=0;
    if(lzma_stream_buffer_decode(&limit,0,NULL,compressed,&in,ENGINE_SIZE,image,&out,ENGINE_DECODED) ||
        in!=ENGINE_SIZE || out!=ENGINE_DECODED)fail("invalid platform image");
    free(compressed); munmap(image,ENGINE_DECODED);
    char **args=calloc(argc+4,sizeof(char*)); if(!args)fail("allocation failed");
    args[0]="bun"; args[1]="-e"; args[2]=BOOT_ENTRY; args[3]="--";
    for(int i=1;i<argc;i++)args[i+3]=argv[i];
    if(setenv("CONTAINERS_LOADED_ENGINE","blake3:" ENGINE_ENTRY,1))fail("cannot bind engine identity");
    fexecve(fd,args,environ); fail(strerror(errno));
}
