import { Injectable } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { DrawEngineService } from '../draws/draw-engine.service';

@Injectable()
export class SchedulerService {
  constructor(private engine: DrawEngineService) {}

  @Cron(CronExpression.EVERY_30_SECONDS)
  async handle() {
    await this.engine.tick();
  }
}
