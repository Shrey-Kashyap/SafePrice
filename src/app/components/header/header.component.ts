import { ChangeDetectionStrategy, Component, ViewEncapsulation } from '@angular/core';
@Component({ selector: 'sp-header', standalone: true, imports: [], templateUrl: './header.component.html', styles: [':host { display: contents; }'], changeDetection: ChangeDetectionStrategy.OnPush, encapsulation: ViewEncapsulation.None })
export class HeaderComponent {}
