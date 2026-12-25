// XPBD 布料：距離約束＋彎曲約束＋人體 SDF 碰撞。gcc -O3 -march=native -ffast-math -shared -fPIC
#include <math.h>
#include <stdlib.h>
#include <string.h>
typedef float f3[3];
static float seg2(const float*p,const float*a,const float*b,const float*c,float*q){ // 最近點
  float ab[3],ac[3],ap[3];for(int i=0;i<3;i++){ab[i]=b[i]-a[i];ac[i]=c[i]-a[i];ap[i]=p[i]-a[i];}
#define D(u,v) (u[0]*v[0]+u[1]*v[1]+u[2]*v[2])
  float d1=D(ab,ap),d2=D(ac,ap),v=0,w=0;
  if(d1<=0&&d2<=0){v=w=0;goto end;}
  float bp[3]={p[0]-b[0],p[1]-b[1],p[2]-b[2]};float d3=D(ab,bp),d4=D(ac,bp);if(d3>=0&&d4<=d3){v=1;goto end;}
  float vc=d1*d4-d3*d2;if(vc<=0&&d1>=0&&d3<=0){v=d1/(d1-d3);goto end;}
  float cp[3]={p[0]-c[0],p[1]-c[1],p[2]-c[2]};float d5=D(ab,cp),d6=D(ac,cp);if(d6>=0&&d5<=d6){w=1;goto end;}
  float vb=d5*d2-d1*d6;if(vb<=0&&d2>=0&&d6<=0){w=d2/(d2-d6);goto end;}
  float va=d3*d6-d5*d4;if(va<=0&&(d4-d3)>=0&&(d5-d6)>=0){w=(d4-d3)/((d4-d3)+(d5-d6));v=1-w;goto end;}
  {float den=1/(va+vb+vc);v=vb*den;w=vc*den;}
end:;float s=0;for(int i=0;i<3;i++){q[i]=a[i]+ab[i]*v+ac[i]*w;s+=(p[i]-q[i])*(p[i]-q[i]);}return s;}
// sdf: 三角形附近 band 內的有號距離；遠處填 band
void sdf(const float*V,const float*N,int nt,const int*T,const float*org,float h,const int*dim,float band,float*out){
  long n=(long)dim[0]*dim[1]*dim[2];float*best=malloc(n*4);for(long i=0;i<n;i++){best[i]=band*band;out[i]=band;}
  for(int t=0;t<nt;t++){const float*a=V+3*T[3*t],*b=V+3*T[3*t+1],*c=V+3*T[3*t+2];int lo[3],hi[3];
    for(int k=0;k<3;k++){float mn=fminf(a[k],fminf(b[k],c[k]))-band,mx=fmaxf(a[k],fmaxf(b[k],c[k]))+band;lo[k]=(int)fmaxf(0,floorf((mn-org[k])/h));hi[k]=(int)fminf(dim[k]-1,ceilf((mx-org[k])/h));}
    for(int z=lo[2];z<=hi[2];z++)for(int y=lo[1];y<=hi[1];y++)for(int x=lo[0];x<=hi[0];x++){float p[3]={org[0]+x*h,org[1]+y*h,org[2]+z*h},q[3];float d=seg2(p,a,b,c,q);long i=((long)z*dim[1]+y)*dim[0]+x;
      if(d<best[i]-1e-12f){best[i]=d;const float*na=N+3*T[3*t],*nb=N+3*T[3*t+1],*nc=N+3*T[3*t+2];float s=0;for(int k=0;k<3;k++)s+=(p[k]-q[k])*(na[k]+nb[k]+nc[k]);out[i]=(s<0?-1:1)*sqrtf(d);}}}
  free(best);}
static float samp(const float*S,const int*d,const float*o,float h,const float*p,float*g){
  float f[3];int i[3];for(int k=0;k<3;k++){float u=(p[k]-o[k])/h;if(u<0||u>=d[k]-1.001f)return 1;i[k]=(int)u;f[k]=u-i[k];}
#define A(x,y,z) S[((long)(i[2]+z)*d[1]+i[1]+y)*d[0]+i[0]+x]
  float c[2][2][2];for(int z=0;z<2;z++)for(int y=0;y<2;y++)for(int x=0;x<2;x++)c[z][y][x]=A(x,y,z);
#define L(a,b,t) ((a)+((b)-(a))*(t))
  float x00=L(c[0][0][0],c[0][0][1],f[0]),x01=L(c[0][1][0],c[0][1][1],f[0]),x10=L(c[1][0][0],c[1][0][1],f[0]),x11=L(c[1][1][0],c[1][1][1],f[0]);
  float y0=L(x00,x01,f[1]),y1=L(x10,x11,f[1]);
  if(g){g[2]=(y1-y0);g[1]=L(x01-x00,x11-x10,f[2]);
    g[0]=L(L(c[0][0][1]-c[0][0][0],c[0][1][1]-c[0][1][0],f[1]),L(c[1][0][1]-c[1][0][0],c[1][1][1]-c[1][1][0],f[1]),f[2]);
    float n=sqrtf(g[0]*g[0]+g[1]*g[1]+g[2]*g[2])+1e-9f;for(int k=0;k<3;k++)g[k]/=n;}
  return L(y0,y1,f[2]);}
// con: ne 組 (i,j)，rest，compliance 類型 kind 0=拉伸 1=斜向 2=彎曲
void sim(int nv,float*X,const float*w,const float*margin,const float*side,int ne,const int*E,const float*R,const float*K,
         const float*S,const int*dim,const float*org,float h,int steps,int sub,float grav,float damp,float fric){
  float*P=malloc(nv*12),*Vv=calloc(nv*3,4);float dt=1.f/60/sub;
  for(int st=0;st<steps;st++){float ramp=fminf(1,(st+1)/20.f);for(int q=0;q<sub;q++){
    for(int i=0;i<nv;i++)for(int k=0;k<3;k++){if(w[i]>0)Vv[3*i+k]=Vv[3*i+k]*(1-damp)+(k==1?-grav*ramp*dt:0);else Vv[3*i+k]=0;P[3*i+k]=X[3*i+k];X[3*i+k]+=Vv[3*i+k]*dt;}
    for(int e=0;e<ne;e++){int a=E[2*e],b=E[2*e+1];float wa=w[a],wb=w[b],s=wa+wb;if(s<=0)continue;float d[3],l=0;for(int k=0;k<3;k++){d[k]=X[3*a+k]-X[3*b+k];l+=d[k]*d[k];}l=sqrtf(l)+1e-9f;
      float c=l-R[e];if(K[e]<0&&c>0)continue;/* 負值＝只抗壓縮 */float al=fabsf(K[e])/(dt*dt);float m=-c/(s+al)/l;for(int k=0;k<3;k++){X[3*a+k]+=wa*m*d[k];X[3*b+k]-=wb*m*d[k];}}
    for(int i=0;i<nv;i++){if(w[i]<=0)continue;float g[3];float d=samp(S,dim,org,h,X+3*i,g);if(d<margin[i]){float c=margin[i]-d;if(c>.01f)c=.01f;for(int k=0;k<3;k++)X[3*i+k]+=g[k]*c;
        float t[3],tn=0,n2=0;for(int k=0;k<3;k++){t[k]=X[3*i+k]-P[3*i+k];tn+=t[k]*g[k];}for(int k=0;k<3;k++){t[k]-=tn*g[k];n2+=t[k]*t[k];}n2=sqrtf(n2)+1e-9f;float f=fminf(1,fric*c/n2);for(int k=0;k<3;k++)X[3*i+k]-=t[k]*f;}
      if(side&&side[i]!=0&&X[3*i]*side[i]<.004f)X[3*i]=.004f*side[i];}
    for(int i=0;i<3*nv;i++)Vv[i]=(X[i]-P[i])/dt;
  }}
  free(P);free(Vv);}
