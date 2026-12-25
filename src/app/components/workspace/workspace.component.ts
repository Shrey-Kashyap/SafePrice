import { ChangeDetectionStrategy, Component, ViewEncapsulation } from '@angular/core';
import { LandingComponent } from '../landing/landing.component';
import { UploadStageComponent } from '../upload-stage/upload-stage.component';
import { MappingStageComponent } from '../mapping-stage/mapping-stage.component';
import { ReviewStageComponent } from '../review-stage/review-stage.component';
import { ExportStageComponent } from '../export-stage/export-stage.component';
@Component({ selector: 'sp-workspace-view', standalone: true, imports: [LandingComponent,UploadStageComponent,MappingStageComponent,ReviewStageComponent,ExportStageComponent], templateUrl: './workspace.component.html', styles: [':host { display: contents; }'], changeDetection: ChangeDetectionStrategy.OnPush, encapsulation: ViewEncapsulation.None })
export class WorkspaceComponent {}
