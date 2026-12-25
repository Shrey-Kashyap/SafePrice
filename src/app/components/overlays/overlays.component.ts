import { ChangeDetectionStrategy, Component, ViewEncapsulation } from '@angular/core';
@Component({ selector: 'sp-overlays', standalone: true, imports: [], templateUrl: './overlays.component.html', styles: [':host { display: contents; }'], changeDetection: ChangeDetectionStrategy.OnPush, encapsulation: ViewEncapsulation.None })
export class OverlaysComponent {}
