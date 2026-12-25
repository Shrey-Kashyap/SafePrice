import { AfterViewInit, ChangeDetectionStrategy, Component, ViewEncapsulation, inject } from '@angular/core';
import { BootstrapService } from './core/bootstrap.service';
import { HeaderComponent } from './components/header/header.component';
import { SidebarComponent } from './components/sidebar/sidebar.component';
import { WorkspaceComponent } from './components/workspace/workspace.component';
import { SamplesComponent } from './components/samples/samples.component';
import { TutorialComponent } from './components/tutorial/tutorial.component';
import { PricingComponent } from './components/pricing/pricing.component';
import { PrivacyComponent } from './components/privacy/privacy.component';
import { FooterComponent } from './components/footer/footer.component';
import { OverlaysComponent } from './components/overlays/overlays.component';
@Component({selector:'app-root',standalone:true,imports:[HeaderComponent,SidebarComponent,WorkspaceComponent,SamplesComponent,TutorialComponent,PricingComponent,PrivacyComponent,FooterComponent,OverlaysComponent],templateUrl:'./app.component.html',styles:[':host { display: contents; }'],changeDetection:ChangeDetectionStrategy.OnPush,encapsulation:ViewEncapsulation.None})
export class AppComponent implements AfterViewInit {
 private readonly bootstrap=inject(BootstrapService);
 async ngAfterViewInit():Promise<void>{
  try{const snapshot=await this.bootstrap.load();if(snapshot)window.__SAFEPRICE_BOOTSTRAP__=snapshot;await this.loadScript('/legacy/vendor/exceljs.min.js');await this.loadScript('/legacy/app.js','module');}
  catch(error){const status=document.getElementById('coreStatus');if(status)status.textContent='Workspace initialization failed';console.error('SafePrice workspace initialization failed',error);}
 }
 private loadScript(src:string,type?:string):Promise<void>{return new Promise((resolve,reject)=>{const selector='script[data-safeprice-src="'+src+'"]';if(document.querySelector(selector)){resolve();return;}const script=document.createElement('script');if(type)script.type=type;script.src=src;script.dataset['safepriceSrc']=src;script.onload=()=>resolve();script.onerror=()=>reject(new Error('Unable to load '+src));document.body.append(script);});}
}
