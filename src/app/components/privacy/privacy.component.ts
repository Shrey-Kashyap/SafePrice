import { ChangeDetectionStrategy, Component, ViewEncapsulation } from '@angular/core';
@Component({ selector: 'sp-privacy-view', standalone: true, imports: [], templateUrl: './privacy.component.html', styles: [':host { display: contents; }'], changeDetection: ChangeDetectionStrategy.OnPush, encapsulation: ViewEncapsulation.None })
export class PrivacyComponent {}
