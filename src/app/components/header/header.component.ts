import { ChangeDetectionStrategy, Component } from '@angular/core';
@Component({ selector: 'sp-header', standalone: true, imports: [], templateUrl: './header.component.html', styles: [':host { display: contents; }'], changeDetection: ChangeDetectionStrategy.OnPush })
export class HeaderComponent {}
