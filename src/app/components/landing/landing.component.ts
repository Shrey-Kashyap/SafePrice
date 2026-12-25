import { ChangeDetectionStrategy, Component } from '@angular/core';
@Component({ selector: 'sp-landing', standalone: true, imports: [], templateUrl: './landing.component.html', styles: [':host { display: contents; }'], changeDetection: ChangeDetectionStrategy.OnPush })
export class LandingComponent {}
