import { Injectable } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { DrawEngineService } from '../draws/draw-engine.service';
import { PlansService } from '../plans/plans.service';
import { CirclesService } from '../circles/circles.service';

@Injectable()
export class SchedulerService {
  constructor(
    private engine: DrawEngineService,
    private plans: PlansService,
    private circles: CirclesService,
  ) {}

  @Cron(CronExpression.EVERY_30_SECONDS)
  async handle() {
    await this.engine.tick();
    await this.plans.tick();
    await this.circles.tick();
  }
}
