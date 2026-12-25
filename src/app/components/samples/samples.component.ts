import { ChangeDetectionStrategy, Component } from '@angular/core';
@Component({ selector: 'sp-samples-view', standalone: true, imports: [], templateUrl: './samples.component.html', styles: [':host { display: contents; }'], changeDetection: ChangeDetectionStrategy.OnPush })
export class SamplesComponent {}
