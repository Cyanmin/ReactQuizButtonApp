#!/usr/bin/env node
import 'source-map-support/register';
import * as cdk from 'aws-cdk-lib';
import { ReactQuizButtonStack } from '../lib/react-quiz-button-stack';

const app = new cdk.App();
new ReactQuizButtonStack(app, 'ReactQuizButtonStack', {
  /* env defaults to account/region from CLI */
});
