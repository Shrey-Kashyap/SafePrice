import { ChangeDetectionStrategy, Component } from '@angular/core';
@Component({ selector: 'sp-tutorial-view', standalone: true, imports: [], templateUrl: './tutorial.component.html', styles: [':host { display: contents; }'], changeDetection: ChangeDetectionStrategy.OnPush })
export class TutorialComponent {}
