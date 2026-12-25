import { ChangeDetectionStrategy, Component, ViewEncapsulation } from '@angular/core';
@Component({ selector: 'sp-pricing-view', standalone: true, imports: [], templateUrl: './pricing.component.html', styles: [':host { display: contents; }'], changeDetection: ChangeDetectionStrategy.OnPush, encapsulation: ViewEncapsulation.None })
export class PricingComponent {}
