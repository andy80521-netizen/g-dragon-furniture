#include <math.h>
// 把三角形畫進貼圖：uv 為像素座標，A 為每角 k 個屬性
void rast(int nt,const float*uv,const float*A,int k,int W,int H,float*out,unsigned char*mask,int id){
 for(int t=0;t<nt;t++){const float*u=uv+6*t,*a=A+3*k*t;float x0=u[0],y0=u[1],x1=u[2],y1=u[3],x2=u[4],y2=u[5];float d=(x1-x0)*(y2-y0)-(x2-x0)*(y1-y0);if(fabsf(d)<1e-9f)continue;
  int lx=(int)floorf(fminf(x0,fminf(x1,x2))-1),hx=(int)ceilf(fmaxf(x0,fmaxf(x1,x2))+1),ly=(int)floorf(fminf(y0,fminf(y1,y2))-1),hy=(int)ceilf(fmaxf(y0,fmaxf(y1,y2))+1);if(lx<0)lx=0;if(ly<0)ly=0;if(hx>W-1)hx=W-1;if(hy>H-1)hy=H-1;
  float e=.6f/ (sqrtf(fabsf(d))+.5f);
  for(int y=ly;y<=hy;y++)for(int x=lx;x<=hx;x++){float px=x+.5f,py=y+.5f;float b=((px-x0)*(y2-y0)-(x2-x0)*(py-y0))/d,c=((x1-x0)*(py-y0)-(px-x0)*(y1-y0))/d,q=1-b-c;if(b<-e||c<-e||q<-e)continue;int in=b>=0&&c>=0&&q>=0;long i=(long)y*W+x;if(!in&&mask[i])continue;
   for(int j=0;j<k;j++)out[i*k+j]=a[j]*q+a[k+j]*b+a[2*k+j]*c;mask[i]=in?id:(mask[i]?mask[i]:id);}}}
