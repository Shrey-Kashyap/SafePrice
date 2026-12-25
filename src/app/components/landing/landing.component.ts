import { ChangeDetectionStrategy, Component, ViewEncapsulation } from '@angular/core';
@Component({ selector: 'sp-landing', standalone: true, imports: [], templateUrl: './landing.component.html', styles: [':host { display: contents; }'], changeDetection: ChangeDetectionStrategy.OnPush, encapsulation: ViewEncapsulation.None })
export class LandingComponent {}
