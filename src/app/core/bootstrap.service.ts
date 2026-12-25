import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { AccountSnapshot, BootstrapSnapshot, PolicyContract } from './api.models';
@Injectable({providedIn:'root'})
export class BootstrapService {
 private readonly http=inject(HttpClient);
 async load():Promise<BootstrapSnapshot|null>{
  try{const headers=new HttpHeaders({'Cache-Control':'no-cache'});const [account,policy]=await Promise.all([firstValueFrom(this.http.get<AccountSnapshot>('/api/account',{headers})),firstValueFrom(this.http.get<PolicyContract>('/api/policy',{headers}))]);if(policy.version!==1||policy.privacy?.spreadsheetProcessing!=='browser-only'||policy.privacy?.rawSpreadsheetUploads!==false)throw new Error('Unsupported SafePrice privacy policy contract');return {account,policy};}
  catch{return null;}
 }
}
