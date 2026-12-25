import { ChangeDetectionStrategy, Component } from '@angular/core';
@Component({ selector: 'sp-overlays', standalone: true, imports: [], templateUrl: './overlays.component.html', styles: [':host { display: contents; }'], changeDetection: ChangeDetectionStrategy.OnPush })
export class OverlaysComponent {}
