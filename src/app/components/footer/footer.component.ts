import { ChangeDetectionStrategy, Component } from '@angular/core';
@Component({ selector: 'sp-footer', standalone: true, imports: [], templateUrl: './footer.component.html', styles: [':host { display: contents; }'], changeDetection: ChangeDetectionStrategy.OnPush })
export class FooterComponent {}
